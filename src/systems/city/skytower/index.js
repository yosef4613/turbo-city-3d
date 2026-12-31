// מגדל הרקיע — מגדל־העל של מרכז העסקים (r3-skytower), עם אגם המזרקות לרגליו.
// בהשראת מגדלי־העל עם תוכנית Y: שלוש כנפיים סביב ליבה משושה, 27 נסיגות שמסתובבות בספירלה כלפי מעלה, חזית זכוכית
// כסופה־כחולה עם סנפירי מתכת אנכיים, קומות טכניות כהות, גלילי ליבה וצריח מחודד. בלילה: חלונות דולקים (השיידר של
// החזיתות), פסי אור לאורך הנסיגות (K.LAMP), טבעות אור בצריח ואור מהבהב בראשו.
// לרגלי המגדל: האגם (מים עם השתקפות של המגדל — מחושבת בשיידר, בלי מעבר ציור נוסף), שפת אבן ומעקה, גשר הולכי רגל,
// מבני "השוק" הנמוכים משני צדי האגם (חנויות בקומת הקרקע ומקמרת), ביתן המבקרים, ספסלים, ונקודת התצפית בקצה הדרומי.
// מופע המזרקות — show.js. הפריסה — layout.js (משותפת עם נתוני העולם).
//
// ביצועים: כל הגאומטריה הקבועה נכנסת לשכבת הקירות של האריח (רמות הפירוט של העיר: רחוק — בלי המשולשים הקטנים והדקים;
// האורות K.LAMP נשארים בכל הרמות — הצללית עם החלונות והפסים בלילה). רשתות משלנו: מי האגם (רק עד ~1.6 ק"מ), הסילונים
// (רק בזמן מופע ועד ~1.2 ק"מ), ונקודות האור של הצריח (בלילה, מכל מקום).
import { farSleep } from '../../../shared/far_sleep.js';
import * as THREE from 'three';
import { Geo, col, mixCol } from '../geo.js';
import { K, U } from '../materials.js';
import { GRID_U } from '../../../shared/grid.js';
import { createKeys } from './keys.js';
import { normRing, wall, flatPoly, offsetRing } from '../buildings.js';
import { FONT, brandFor } from '../brands.js';
import { typeOfBrand } from '../street/types.js';
import { buildSkyHelipad } from './helipad.js'; // r5-fly
import { SKY, toWorld, yOutline, wingLengths, tierY, ledgePairs, lakeRing, siteBuildings, headingOf } from './layout.js';
import { createShow } from './show.js';
import { buildExtras } from './extras.js';
import { buildExpo } from './expo.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { createInteriorLoader, settled, enterSay } from '../../../core/interior_loader.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';
import { seeThrough } from '../../../shared/see_through.js';
import { createSlideDoors } from '../../../shared/slide_doors.js';

const edgeLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const TW = (p) => toWorld(p[0], p[1]);

// מרובע שפונה למעלה
function upQuad(g, a, b, c, d, colr, par) {
  const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par); else g.quadAuto(a, d, c, b, colr, par);
}
// מרובע אנכי שפונה הרחק מהנקודה (px, pz)
function outQuad(g, a, b, c, d, colr, par, px, pz, fac, inv = false) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx;
  const mx = (a[0] + c[0]) / 2, mz = (a[2] + c[2]) / 2;
  const f = fac || [[0, 0], [0, 0], [0, 0], [0, 0]];
  if ((nx * (mx - px) + nz * (mz - pz) >= 0) !== inv) g.quadAuto(a, b, c, d, colr, par, f[0], f[1], f[2], f[3]);
  else g.quadAuto(a, d, c, b, colr, par, f[0], f[3], f[2], f[1]);
}

export function withSkytower(lm, { world, env, ctx }) {
  if (!lm) return lm;
  const blds = new Map();
  for (const b of world.buildings || []) if (b.block === SKY.block && (b.style === 'skytower' || b.style === 'souk' || b.style === 'skylobby')) blds.set(b.id, b);
  const tb = [...blds.values()].find((b) => b.style === 'skytower');
  if (!tb) return lm; // עולם ישן (בלי המגרש) — כלום
  const done = lm.done || new Set();
  const warn = (m) => { try { ctx.warn('מגדל הרקיע: ' + m); } catch (e) { /* */ } };
  const parts = {};
  const safe = (name, fn) => { try { parts[name] = fn() || true; done.add(name); } catch (e) { done.add('!' + name); warn(name + ' — ' + (e && e.message)); } };
  const [tx, tz] = toWorld(SKY.T[0], SKY.T[1]);
  const G0 = env.H(tx, tz); // המגרש שטוח (6 מ')
  const geoAt = (x, z) => env.geo(x, z, 'walls');
  const board = env.signBoard;
  const SIGN_EM = [0.1, 0.95];

  // ---------- המגדל ----------
  safe('skytower', () => {
    const g = geoAt(tx, tz);
    const y0 = G0 + 0.05;
    const glass = col('#9EB6CA'), tech = col('#6F7C86'), ledgeC = col('#CDD3D8'), parC = col('#DDE2E6'), led = col('#D2E4FF');
    const PG = [K.CURTAIN, 7101, 3.9, 2]; // קיר מסך עם סנפירים אנכיים בהירים
    const Ls = wingLengths();
    const N = SKY.tiers;
    for (let k = 0; k < N; k++) {
      const ya = y0 + tierY(k), yb = y0 + tierY(k + 1);
      const ring = normRing(yOutline(Ls[k]).map(TW));
      const techBand = k % 6 === 5; // קומה טכנית (תריסים כהים) בראש כל שש נסיגות
      const yc = techBand ? yb - 4.2 : yb;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        const bays = Math.max(1, Math.round(edgeLen(a, c) / 1.55));
        wall(g, a, c, ya, yc, ya - y0, yc - y0, bays, glass, PG);
        if (techBand) wall(g, a, c, yc, yb, 0, yb - yc, bays, tech, [K.LOUVER, 0, 3, 0]);
      }
      // המדף של הנסיגה: הכנף שמתקצרת בנסיגה הבאה
      if (k + 1 < N) {
        const wi = (k + 1) % 3, La = Ls[k][wi], Lb = Ls[k + 1][wi];
        if (La - Lb > 0.05) {
          const pr = ledgePairs(wi, La, Lb).map(([o, n]) => [TW(o), TW(n)]);
          for (let j = 0; j + 1 < pr.length; j++) {
            const [o0, n0] = pr[j], [o1, n1] = pr[j + 1];
            upQuad(g, [o0[0], yb, o0[1]], [o1[0], yb, o1[1]], [n1[0], yb, n1[1]], [n0[0], yb, n0[1]], ledgeC, [K.ROOF, 0, 3, 0]);
          }
          // מעקה + פס אור לאורך השפה החיצונית (והצדדים)
          const edge = [pr[0][1], ...pr.map((p) => p[0]), pr[pr.length - 1][1]];
          for (let j = 0; j + 1 < edge.length; j++) {
            const a = edge[j], c = edge[j + 1];
            outQuad(g, [a[0], yb, a[1]], [c[0], yb, c[1]], [c[0], yb + 1.05, c[1]], [a[0], yb + 1.05, a[1]], parC, [K.PLAIN, 0, 3, 0], tx, tz);
            outQuad(g, [a[0], yb + 1.05, a[1]], [c[0], yb + 1.05, c[1]], [c[0], yb + 1.4, c[1]], [a[0], yb + 1.4, a[1]], led, [K.LAMP, 0, 3, 0], tx, tz);
          }
        }
      }
    }
    // גג ה-Y (מניפה מהמרכז — הצורה "כוכבית" ביחס למרכז)
    const yTop = y0 + SKY.Hb;
    const top = normRing(yOutline(Ls[N - 1]).map(TW));
    for (let i = 0; i < top.length; i++) {
      const a = top[i], c = top[(i + 1) % top.length];
      g.triAuto([tx, yTop, tz], [c[0], yTop, c[1]], [a[0], yTop, a[1]], ledgeC, [K.ROOF, 0, 3, 0]);
    }
    // פס אור סביב הגג
    for (let i = 0; i < top.length; i++) {
      const a = top[i], c = top[(i + 1) % top.length];
      wall(g, a, c, yTop, yTop + 0.9, 0, 0.9, 1, parC, [K.PLAIN, 0, 3, 0]);
      wall(g, a, c, yTop + 0.9, yTop + 1.25, 0, 0.35, 1, led, [K.LAMP, 0, 3, 0]);
    }
    // גלילי הליבה
    let y = yTop, r = SKY.core[0][0];
    for (const [rc, hc] of SKY.core) {
      g.cyl(tx, y, tz, rc, rc, hc, 18, glass, [K.CURTAIN, 7102, 3.9, 2], { bays: 1.55, topCol: ledgeC, topPar: [K.ROOF, 0, 3, 0] });
      g.cyl(tx, y + hc - 0.9, tz, rc + 0.12, rc + 0.12, 0.35, 18, led, [K.LAMP, 0, 3, 0], { noTop: true });
      y += hc; r = rc;
    }
    // הצריח: מקטעים מתחדדים עם טבעות אור
    const [s0, s1, sh] = SKY.spire, nS = 8;
    for (let k = 0; k < nS; k++) {
      const ra = s0 + (s1 - s0) * (k / nS), rb = s0 + (s1 - s0) * ((k + 1) / nS);
      g.cyl(tx, y + (sh * k) / nS, tz, ra, rb, sh / nS, 10, parC, [K.PLAIN, 0, 3, 0], { noTop: k < nS - 1 });
      if (k < nS - 1) g.cyl(tx, y + (sh * (k + 1)) / nS - 0.5, tz, rb + 0.1, rb + 0.1, 0.4, 10, led, [K.LAMP, 0, 3, 0], { noTop: true });
    }
    // סנפירים אנכיים בבסיס הצריח (כמו מגדלי־העל) — שלושה, בכיווני הכנפיים
    for (let i = 0; i < 3; i++) {
      const a = Math.PI + (i * Math.PI * 2) / 3, dv = Math.sin(a), ds = Math.cos(a);
      const [fx0, fz0] = toWorld(SKY.T[0] + dv * (r + 0.4), SKY.T[1] + ds * (r + 0.4)), [fx1, fz1] = toWorld(SKY.T[0] + dv * 1.4, SKY.T[1] + ds * 1.4);
      g.beam(fx0, y - 18, fz0, fx1, y + 16, fz1, 0.5, parC, [K.PLAIN, 0, 3, 0]);
    }
    // הכניסה: חופה מזכוכית בין שתי הכנפיים הדרומיות (מול האגם)
    const [ex0, ez0] = toWorld(0, -26.5), ang = SKY.ang;
    g.box(ex0, y0 + 5.6, ez0, 16, 9, 0.45, -ang, col('#E7EBEE'), [K.PLAIN, 0, 3, 0], { topCol: col('#BFD3E2'), topPar: [K.GLASS, 0, 3, 0] });
    g.box(ex0, y0 + 5.45, ez0, 15.6, 8.6, 0.15, -ang, col('#FFF3D6'), [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
    for (const sv of [-7.4, 7.4]) { const [px, pz] = toWorld(sv, -22.6); g.cyl(px, y0, pz, 0.28, 0.28, 5.6, 10, col('#D8DCDF'), [K.PLAIN, 0, 3, 0]); }
    // התנגשות: הבסיס (ה-Y) עד ראש הנסיגות
    // r5-fly: הקירות לפי הנסיגות (כל 3), ולא הבסיס הרחב עד למעלה — מי שטס ליד המגדל פוגע רק במה שרואים
    const solid = (ring, a, b) => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
      env.addCollider({ minX, maxX, minZ, maxZ, h: b - G0, id: tb.id, y0: a, y1: b }, ring);
    };
    for (let k = 0; k < N; k += 3) solid(normRing(yOutline(Ls[k]).map(TW)), k ? y0 + tierY(k) : y0 - 0.6, y0 + tierY(Math.min(N, k + 3)));
    solid(normRing(Array.from({ length: 10 }, (_, i) => [tx + Math.cos(i * Math.PI / 5) * 8.2, tz + Math.sin(i * Math.PI / 5) * 8.2])), yTop, y);
    solid(normRing(Array.from({ length: 6 }, (_, i) => [tx + Math.cos(i * Math.PI / 3) * 2.4, tz + Math.sin(i * Math.PI / 3) * 2.4])), y, y + sh);
    buildSkyHelipad(g, env.H);
    return { top: y + sh, y0 };
  });

  // ---------- מבני השוק סביב האגם וביתן המבקרים ----------
  const sandC = col('#E2CCA2'), sandD = col('#CDB487');
  function soukBuilding(b) {
    const ring = normRing(b.poly);
    let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length;
    const g = geoAt(cx, cz);
    let gMax = -Infinity, gMin = Infinity; for (const p of ring) { const h = env.H(p[0], p[1]); gMax = Math.max(gMax, h); gMin = Math.min(gMin, h); }
    const y0 = gMax + 0.05, yb = gMin - 0.6, top = y0 + b.h - 1.0, GF = 4.6;
    // הקיר שפונה לאגם (מרכז הגוש) והקיר שפונה לרחוב
    const [ccx, ccz] = toWorld(0, 30);
    let lakeWall = 0, streetWall = 0, bl = -Infinity, bs = Infinity;
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
      const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
      const dot = nx * (ccx - (a[0] + c[0]) / 2) + nz * (ccz - (a[1] + c[1]) / 2);
      const dd = dot / Math.hypot(ccx - (a[0] + c[0]) / 2, ccz - (a[1] + c[1]) / 2);
      if (dd > bl) { bl = dd; lakeWall = i; }
      if (dd < bs) { bs = dd; streetWall = i; }
    });
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
      const bays = Math.max(1, Math.round(L / 3.6));
      wall(g, a, c, yb, y0, -(y0 - yb), 0, bays, mixCol(sandC, [0.3, 0.3, 0.3], 0.3), [K.PLAIN, 0, 3, 0]);
      const shop = i === lakeWall || i === streetWall; // בחזית חנות שבר הזרע = רוחב המפרץ/16 (street/shader.js); זרע שלם הבהב בין 0 ל-16 מ' ונתן נקודות מרצדות בחלון
      if (shop) wall(g, a, c, y0, y0 + GF, 0, GF, Math.max(1, Math.round(L / 4.6)), sandD, [K.STORE, b.id * 7 + i + L / Math.max(1, Math.round(L / 4.6)) / 16, 4.4, 2 * typeOfBrand(brandFor(b.id))]);
      else wall(g, a, c, y0, y0 + GF, 0, GF, bays, sandC, [K.PUNCHED, b.id + i, 4.4, 0.35]);
      wall(g, a, c, y0 + GF, top, GF, top - y0, bays, sandC, [K.PUNCHED, b.id + i, 3.7, 0.42]);
      // שלט חנות (מותגים — env.addSign)
      if (shop && L > 6) env.addSign({ bid: b.id, brand: b.brand || null, use: 'commercial', district: 'downtown', a, c, y: y0 + 3.35, h: 1.0, w: Math.min(L * 0.6, 9), style: 'souk' });
    });
    // גג שטוח, מעקה עם "שיניים", פרגולה על הגג
    flatPoly(g, offsetRing(ring, -0.3), top, col('#D9CBB0'), [K.ROOF, b.id, 3, 0]);
    const inner = offsetRing(ring, -0.35);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], ia = inner[i], ic = inner[(i + 1) % ring.length];
      wall(g, a, c, top, top + 1.0, 0, 1, 1, sandC, [K.PLAIN, 0, 3, 0]);
      wall(g, ic, ia, top, top + 1.0, 0, 1, 1, sandD, [K.PLAIN, 0, 3, 0]);
      const L = edgeLen(a, c), n = Math.floor(L / 2.2);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t;
        g.box(x - (c[1] - a[1]) / L * -0.17, top + 1.0, z + (c[0] - a[0]) / L * -0.17, 0.9, 0.34, 0.55, Math.atan2(c[1] - a[1], c[0] - a[0]), sandC, [K.PLAIN, 0, 3, 0]);
      }
    }
    // מקמרת לאורך הקיר שפונה לאגם: עמודים וגג בולט (2.6 מ'), ומנורות תחתיו
    {
      const a = ring[lakeWall], c = ring[(lakeWall + 1) % ring.length], L = edgeLen(a, c);
      const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz, nz = -ux, ang = Math.atan2(uz, ux);
      const n = Math.max(2, Math.round(L / 3.4));
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = a[0] + (c[0] - a[0]) * t + nx * 2.0, z = a[1] + (c[1] - a[1]) * t + nz * 2.0;
        g.box(x, y0, z, 0.55, 0.55, GF - 0.35, ang, sandC, [K.PLAIN, 0, 3, 0]);
      }
      const mx = (a[0] + c[0]) / 2 + nx * 1.15, mz = (a[1] + c[1]) / 2 + nz * 1.15;
      g.box(mx, y0 + GF - 0.35, mz, L, 2.5, 0.55, ang, sandC, [K.PLAIN, 0, 3, 0], { topCol: col('#D9CBB0'), topPar: [K.ROOF, 0, 3, 0], bottom: true });
      g.box(mx, y0 + GF - 0.42, mz, L * 0.96, 2.0, 0.08, ang, col('#FFE2A8'), [K.LAMP, 0, 3, 0], { noTop: true, bottom: true });
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: top + 1 - gMin, id: b.id, y0: yb, y1: top + 1, exact: true }, ring); // exact — קיר מדויק להולך הרגל: יש כאן חנויות
  }
  safe('souk', () => { for (const b of blds.values()) if (b.style === 'souk') soukBuilding(b); });

  safe('skylobby', () => {
    const b = [...blds.values()].find((q) => q.style === 'skylobby'); if (!b) return;
    const ring = normRing(b.poly);
    let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length;
    const g = geoAt(cx, cz), y0 = G0 + 0.05, top = y0 + b.h;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
      wall(g, a, c, y0, top, 0, b.h, Math.max(1, Math.round(L / 1.6)), col('#B7CCDB'), [K.CURTAIN, 7103, 4.5, 1]);
      wall(g, a, c, top, top + 0.8, 0, 0.8, 1, col('#E9ECEE'), [K.PLAIN, 0, 3, 0]);
      wall(g, a, c, top + 0.8, top + 1.1, 0, 0.3, 1, col('#D2E4FF'), [K.LAMP, 0, 3, 0]);
    }
    flatPoly(g, ring, top, col('#D0D4D8'), [K.ROOF, b.id, 3, 0]);
    // שלטים: "מגדל הרקיע · תצפית" — לרחוב (צפון) ולכיכר (מערב)
    const sign = board.cell(1024, 200, (x2, w, h) => {
      x2.fillStyle = '#0d2233'; x2.fillRect(0, 0, w, h);
      x2.strokeStyle = '#9EC9E8'; x2.lineWidth = 6; x2.strokeRect(8, 8, w - 16, h - 16);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
      x2.font = `900 92px ${FONT}`; x2.fillStyle = '#F3F7FA'; x2.fillText('מגדל הרקיע', w / 2, h / 2 - 22);
      x2.font = `700 50px ${FONT}`; x2.fillStyle = '#FFD98A'; x2.fillText('תצפית · קומה 148', w / 2, h / 2 + 50);
    });
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], L = edgeLen(a, c);
      const nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
      if (nz < -0.7 || nx < -0.7) board.add(sign, new THREE.PlaneGeometry(Math.min(L * 0.8, 12), Math.min(L * 0.8, 12) * 0.195), (a[0] + c[0]) / 2 + nx * 0.25, top - 3.2, (a[1] + c[1]) / 2 + nz * 0.25, Math.atan2(nx, nz), SIGN_EM);
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
    env.addCollider({ minX, maxX, minZ, maxZ, h: b.h + 1.1, id: b.id, y0: y0 - 0.6, y1: top + 1.1 }, ring);
  });

  // ---------- האגם: שפת אבן, מעקה, גשר, ספסלים, תצפית ----------
  const WY = G0 + 0.32; // פני המים
  safe('lake', () => {
    const [lx, lz] = toWorld(0, 30);
    const g = geoAt(lx, lz);
    const y0 = G0 + 0.12;
    const inner = lakeRing(0).map(TW), outer = lakeRing(0.9).map(TW);
    const stone = col('#E9DCC3'), stoneD = col('#CDBE9F');
    const cY = y0 + 0.5; // ראש השפה
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length, a = inner[i], b = inner[j], A = outer[i], B = outer[j];
      upQuad(g, [a[0], cY, a[1]], [b[0], cY, b[1]], [B[0], cY, B[1]], [A[0], cY, A[1]], stone, [K.STONE, 0, 3, 0]);
      // הקיר הפנימי (אל המים) והחיצוני
      outQuad(g, [a[0], WY - 0.4, a[1]], [b[0], WY - 0.4, b[1]], [b[0], cY, b[1]], [a[0], cY, a[1]], stoneD, [K.STONE, 0, 3, 0], lx, lz, null, true);
      outQuad(g, [A[0], y0 - 0.2, A[1]], [B[0], y0 - 0.2, B[1]], [B[0], cY, B[1]], [A[0], cY, A[1]], stoneD, [K.STONE, 0, 3, 0], lx, lz);
    }
    // מעקה: עמודונים וצינור עליון (פנימה מהשפה החיצונית)
    const rail = lakeRing(0.55).map(TW), steel = col('#C9CED2');
    let acc = 0;
    for (let i = 0; i < rail.length; i++) {
      const a = rail[i], b = rail[(i + 1) % rail.length], L = edgeLen(a, b);
      g.beam(a[0], cY + 0.95, a[1], b[0], cY + 0.95, b[1], 0.07, steel, [K.PLAIN, 0, 3, 0]);
      g.beam(a[0], cY + 0.5, a[1], b[0], cY + 0.5, b[1], 0.04, steel, [K.PLAIN, 0, 3, 0]);
      acc += L;
      if (acc > 2.4 || i === 0) { acc = 0; g.beam(a[0], cY, a[1], a[0], cY + 0.95, a[1], 0.07, steel, [K.PLAIN, 0, 3, 0]); }
    }
    // התנגשות: האגם (גובה המעקה) — לא נכנסים למים ברכב או ברגל. פתוח רק רצועת גשר הולכי הרגל (למטה: סיפון ומעקות)
    let minX, maxX, minZ, maxZ;
    const outerL = lakeRing(0.9), gap = 1.7; // בקואורדינטות המקומיות (v, s)
    for (const [cut, sg] of [[SKY.bridgeS - gap, 1], [SKY.bridgeS + gap, -1]]) {
      const part = [];
      for (let i = 0; i < outerL.length; i++) {
        const a = outerL[i], b = outerL[(i + 1) % outerL.length], da = (cut - a[1]) * sg, db = (cut - b[1]) * sg;
        if (da >= 0) part.push(a);
        if (da * db < 0) part.push([a[0] + (b[0] - a[0]) * (da / (da - db)), cut]);
      }
      const r = part.map(TW);
      minX = Math.min(...r.map((p) => p[0])); maxX = Math.max(...r.map((p) => p[0])); minZ = Math.min(...r.map((p) => p[1])); maxZ = Math.max(...r.map((p) => p[1]));
      env.addCollider({ minX, maxX, minZ, maxZ, h: 1.6, id: 'skytower-lake', y0: y0 - 0.5, y1: cY + 1.0 }, normRing(r));
    }

    // גשר הולכי הרגל (קשת נמוכה) מעל הקצה הדרומי של האגם
    const sB = SKY.bridgeS, half = SKY.lake.v + 1.2, nB = 16, bw = 1.7;
    const deck = col('#EDE7DA'), side = col('#D9D2C3');
    const P = (v, s) => TW([v, s]);
    for (let k = 0; k < nB; k++) {
      const v0 = -half + (2 * half * k) / nB, v1 = -half + (2 * half * (k + 1)) / nB;
      const h0 = cY + 0.2 + 1.5 * Math.sin((Math.PI * k) / nB), h1 = cY + 0.2 + 1.5 * Math.sin((Math.PI * (k + 1)) / nB);
      const a0 = P(v0, sB - bw), a1 = P(v1, sB - bw), b0 = P(v0, sB + bw), b1 = P(v1, sB + bw);
      upQuad(g, [a0[0], h0, a0[1]], [a1[0], h1, a1[1]], [b1[0], h1, b1[1]], [b0[0], h0, b0[1]], deck, [K.DECK, 0, 3, 0]);
      for (const [p0, p1] of [[a0, a1], [b0, b1]]) {
        outQuad(g, [p0[0], h0 - 0.45, p0[1]], [p1[0], h1 - 0.45, p1[1]], [p1[0], h1, p1[1]], [p0[0], h0, p0[1]], side, [K.PLAIN, 0, 3, 0], ...P(0, sB));
        g.beam(p0[0], h0 + 1.0, p0[1], p1[0], h1 + 1.0, p1[1], 0.08, steel, [K.PLAIN, 0, 3, 0]);
        g.beam(p0[0], h0, p0[1], p0[0], h0 + 1.0, p0[1], 0.06, steel, [K.PLAIN, 0, 3, 0]);
        // פס אור מתחת למאחז היד
        g.beam(p0[0], h0 + 0.9, p0[1], p1[0], h1 + 0.9, p1[1], 0.05, col('#CFE2FF'), [K.LAMP, 0, 3, 0]);
      }
      upQuad(g, [a0[0], h0 - 0.45, a0[1]], [b0[0], h0 - 0.45, b0[1]], [b1[0], h1 - 0.45, b1[1]], [a1[0], h1 - 0.45, a1[1]], side, [K.PLAIN, 0, 3, 0]);
      // הולכים על הגשר: סיפון בגובה המצויר, ומעקה שעוצר בשני הצדדים
      const c0 = P(v0, sB), c1 = P(v1, sB);
      env.addDeck({ ei: -1, ax: c0[0], az: c0[1], bx: c1[0], bz: c1[1], ya: h0, yb: h1, w: bw, ext: false });
      for (const [p0, p1] of [[a0, a1], [b0, b1]]) env.addCollider({ minX: Math.min(p0[0], p1[0]) - 0.08, maxX: Math.max(p0[0], p1[0]) + 0.08, minZ: Math.min(p0[1], p1[1]) - 0.08, maxZ: Math.max(p0[1], p1[1]) + 0.08, h: 1.2, id: 'skytower-footbridge', y0: h0, y1: h1 + 1.0 });
    }
    // כבש קצר מהקרקע אל כל קצה של הגשר (בלעדיו — מדרגה של 80 ס"מ)
    for (const e of [-1, 1]) {
      const yb = cY + 0.2, ya = G0 + 0.05, v0 = e * (half + 2.2), v1 = e * half;
      const q0 = P(v0, sB - bw), q1 = P(v1, sB - bw), r0 = P(v0, sB + bw), r1 = P(v1, sB + bw);
      upQuad(g, [q0[0], ya, q0[1]], [q1[0], yb, q1[1]], [r1[0], yb, r1[1]], [r0[0], ya, r0[1]], deck, [K.DECK, 0, 3, 0]);
      for (const [p0, p1] of [[q0, q1], [r0, r1]]) outQuad(g, [p0[0], ya - 0.2, p0[1]], [p1[0], ya - 0.2, p1[1]], [p1[0], yb, p1[1]], [p0[0], ya, p0[1]], side, [K.PLAIN, 0, 3, 0], ...P(e * half, sB));
      const c0 = P(v0, sB), c1 = P(v1, sB);
      env.addDeck({ ei: -1, ax: c0[0], az: c0[1], bx: c1[0], bz: c1[1], ya, yb, w: bw, ext: false });
    }
    // ספסלים: בטיילת הדרומית (פונים אל המגדל) ובכיכר הצפונית
    const bench = (v, s, faceS) => {
      const [x, z] = P(v, s), ang = -SKY.ang;
      g.box(x, y0, z, 2.2, 0.6, 0.45, ang, col('#8A6A4A'), [K.PLAIN, 0, 3, 0], { topCol: col('#9B7A56') });
      const [bx, bz] = P(v, s + faceS * 0.32);
      g.box(bx, y0 + 0.45, bz, 2.2, 0.08, 0.5, ang, col('#8A6A4A'), [K.PLAIN, 0, 3, 0]);
    };
    for (const v of [-15, -9, -3, 3, 9, 15]) bench(v, 75.6, 1);
    for (const v of [-11, -5, 5, 11]) bench(v, -13.5, -1);
    // נקודת התצפית: רחבה מוגבהת קלות עם שלט
    const [vx, vz] = P(SKY.view[0], SKY.view[1] - 1.5);
    g.box(vx, y0, vz, 14, 3.4, 0.18, -SKY.ang, col('#E3D6BC'), [K.STONE, 0, 3, 0]);
    const plaque = board.cell(768, 256, (x2, w, h) => {
      x2.fillStyle = '#16303f'; x2.fillRect(0, 0, w, h);
      x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
      x2.font = `900 64px ${FONT}`; x2.fillStyle = '#FFE6A6'; x2.fillText('אגם המזרקות', w / 2, 70);
      x2.font = `700 40px ${FONT}`; x2.fillStyle = '#E8F1F6'; x2.fillText('מופע מים ואור בכל כמה דקות', w / 2, 150);
      x2.font = `600 34px ${FONT}`; x2.fillStyle = '#9EC9E8'; x2.fillText('מגדל הרקיע · 484 מטר', w / 2, 210);
    });
    const [qx, qz] = P(-9, 77.6);
    g.box(qx, y0, qz, 0.25, 0.25, 1.2, -SKY.ang, col('#3a3f44'), [K.PLAIN, 0, 3, 0]);
    board.add(plaque, new THREE.PlaneGeometry(1.8, 0.6), qx, y0 + 1.25, qz, Math.atan2(Math.sin(SKY.ang), Math.cos(SKY.ang)), SIGN_EM);
  });

  // ---------- מי האגם (רשת משלנו): אדוות, השתקפות השמיים, והשתקפות המגדל (קרן בשיידר) ----------
  safe('water', () => {
    const ring = lakeRing(0.05).map(TW);
    const [lx, lz] = toWorld(0, 30);
    const pos = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      pos.push(lx, WY, lz, b[0], WY, b[1], a[0], WY, a[1]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    // סדר הנקודות: מלמעלה הן עם כיוון השעון או נגדו — ממילא DoubleSide
    geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNight: U.uNight, uTime: U.uTime, uSkyTop: U.uSkyTop, uSkyHor: U.uSkyHor, uSun: U.uSun, uSunCol: U.uSunCol, uLit: U.uLit, uGrid: GRID_U.uGrid, uGridOn: GRID_U.uGridOn,
        uTower: { value: new THREE.Vector4(tx, G0, tz, SKY.Hb) }, uShow: { value: new THREE.Vector4(0, 0, 0, 0) }, uShowCol: { value: new THREE.Color(0x66ccff) } },
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'skytower-lake';
    mesh.matrixAutoUpdate = false;
    mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false;
    return { mesh, mat };
  });

  // ---------- אור הצריח: אדום מהבהב בראש, ולבנים בראש הנסיגות (נקודות — נראות מכל מקום בלילה) ----------
  safe('beacon', () => {
    const T = parts.skytower;
    const P = [], C = [], S = [], M = [];
    const add = (x, y, z, c, s, m) => { P.push(x, y, z); C.push(...c); S.push(s); M.push(m); };
    add(tx, T.top + 0.6, tz, [1, 0.08, 0.04], 7, 1);
    const yTop = T.y0 + SKY.Hb;
    for (let i = 0; i < 3; i++) { const a = Math.PI + (i * Math.PI * 2) / 3; const [x, z] = toWorld(SKY.T[0] + Math.sin(a) * 9, SKY.T[1] + Math.cos(a) * 9); add(x, yTop + 1.6, z, [1, 0.12, 0.05], 4, 2); }
    add(tx, T.y0 + SKY.Hb + 94, tz, [1, 1, 1], 5, 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    geo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(C), 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(S), 1));
    geo.setAttribute('aMode', new THREE.BufferAttribute(new Float32Array(M), 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(tx, T.y0 + 300, tz), 400);
    const uPx = { value: 600 };
    const mat = new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight, uTime: U.uTime, uPx }, vertexShader: BEACON_VERT, fragmentShader: BEACON_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pts = new THREE.Points(geo, mat);
    pts.name = 'skytower-beacon'; pts.renderOrder = 3; pts.matrixAutoUpdate = false;
    pts.userData.tcShadowSet = true; pts.castShadow = false; pts.receiveShadow = false;
    return { pts, uPx };
  });

  // ---------- הצללית הרחוקה (low): מעבר לטווח הראייה (camera.far) המגדל לא מצויר — אז מציירים צללית פשוטה שלו
  // בתוך הטווח, על הקו מהמצלמה אל המגדל, מוקטנת באותו יחס (אותו גודל זוויתי) — כך הוא בקו הרקיע מכל מקום בעיר.
  // ~900 משולשים, החומר של החזיתות (חלונות דולקים ופסי האור בלילה). מוצגת רק כשצריך.
  safe('impostor', () => {
    const g = new Geo(4096), y0 = G0 + 0.05;
    const glass = col('#9EB6CA'), led = col('#D2E4FF'), ledgeC = col('#CDD3D8');
    const Ls = wingLengths();
    const simp = (L) => yOutline(L).filter((_, j) => { const m = j % 10; return m === 0 || m === 1 || m === 3 || m === 5 || m === 7 || m === 9; });
    for (let k = 0; k < SKY.tiers; k += 3) {
      const ya = y0 + tierY(k), yb = y0 + tierY(Math.min(SKY.tiers, k + 3));
      const ring = normRing(simp(Ls[k]).map(TW));
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        wall(g, a, c, ya, yb - 0.5, ya - y0, yb - 0.5 - y0, Math.max(1, Math.round(edgeLen(a, c) / 1.55)), glass, [K.CURTAIN, 7101, 3.9, 2]);
        wall(g, a, c, yb - 0.5, yb, 0, 0.5, 1, led, [K.LAMP, 0, 3, 0]);
      }
      if (k + 3 >= SKY.tiers) for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length]; g.triAuto([tx, yb, tz], [c[0], yb, c[1]], [a[0], yb, a[1]], ledgeC, [K.ROOF, 0, 3, 0]); }
    }
    let y = y0 + SKY.Hb;
    for (const [rc, hc] of SKY.core) { g.cyl(tx, y, tz, rc, rc, hc, 10, glass, [K.CURTAIN, 7102, 3.9, 2], { bays: 1.55 }); y += hc; }
    g.cyl(tx, y, tz, SKY.spire[0], SKY.spire[1], SKY.spire[2], 6, col('#DDE2E6'), [K.PLAIN, 0, 3, 0]);
    const mesh = new THREE.Mesh(g.build(), env.mats.facade);
    mesh.name = 'skytower-far';
    mesh.matrixAutoUpdate = false; mesh.visible = false; // (three חותכת לפי התמונה: הגאומטריה כבר בעולם, והכדור שלה מדויק)
    mesh.userData.tcShadowSet = true; mesh.castShadow = false; mesh.receiveShadow = false;
    return { mesh };
  });

  // ---------- המזרקות והמופע ----------
  safe('show', () => createShow({ ctx, G0, WY }));
  safe('keys', () => createKeys({ ctx, show: parts.show, G0: env.H })); // r9: ארבעה מקשים שמנגנים את המזרקות

  // ---------- שלב 2: בנייני הציון הנוספים (extras.js) ----------
  let extras = null;
  try { extras = buildExtras({ world, env, ctx, safe }); } catch (e) { warn('בנייני הציון — ' + (e && e.message)); }
  if (extras && extras.group) env.extra.push(extras.group);
  // היכל התערוכות (במקום האצטדיון של גרסה 1)
  safe('expo', () => buildExpo({ world, env }));

  // ---------- הרכבה ----------
  const group = new THREE.Group();
  group.name = 'skytower';
  if (parts.water && parts.water.mesh) group.add(parts.water.mesh);
  if (parts.beacon && parts.beacon.pts) group.add(parts.beacon.pts);
  if (parts.show && parts.show.mesh) group.add(parts.show.mesh);
  if (parts.impostor && parts.impostor.mesh) group.add(parts.impostor.mesh);
  env.extra.push(group);

  let render = null;
  const far = { on: false }, _far = new THREE.Matrix4();
  const prevFrame = lm.frame, prevStep = lm.step;
  lm.done = done;
  // ---------- מגדל הרקיע מבפנים (r3-skytower-in): נכנסים ויוצאים בהליכה (core/walkdoor.js) בדלת שמתחת לחופה → הלובי; המעלית → התצפית ----------
  const [doorX, doorZ] = toWorld(0, SKY.T[1] + 10.4);
  const sill = toWorld(0, SKY.T[1] + 9.5), outN = [toWorld(0, 1)[0] - toWorld(0, 0)[0], toWorld(0, 1)[1] - toWorld(0, 0)[1]]; // הסף: לפני הפינה שעוצרת את השחקן
  const outP = arrive(sill, outN, 'exit');
  const IN = { ctl: null, loading: false };
  // הדלת מבחוץ: משקוף, שתי כנפי זכוכית שנפתחות ואור מהלובי — בפינה שבין שתי הכנפיים הדרומיות
  const front = createSlideDoors({ w: 3.0, h: 3, signs: ['כניסה · מגדל הרקיע'], color: '#3a2f22', accent: '#d9b163' });
  { const [fx, fz] = toWorld(0, SKY.T[1] + 9.0); front.group.name = 'skytower-door'; front.group.position.set(fx, G0 + 0.05, fz); front.group.rotation.y = Math.atan2(-outN[0], -outN[1]); front.group.visible = false; group.add(front.group); }
  // מבחוץ רואים את הלובי עצמו (shared/see_through.js). מבפנים העיר ממילא אמיתית: הפנים של המגדל עומד בעולם
  const SEE = seeThrough(ctx);
  { const q = front.group.position; SEE.door('skytower', { x: q.x - outN[0] * 0.12, y: q.y, z: q.z - outN[1] * 0.12, nx: outN[0], nz: outN[1], w: 2.96, h: 2.98 }); }
  function lookIn() {
    if (SEE.off || SEE.has('skytower') || !LOAD.ready() || IN.ctl || IN.loading) return; const V = LOAD.value(), F = V && V.floors.lobby; if (!F) return;
    SEE.inside('skytower', { objs: [V.root], layer: 0, x: F.cx + F.exitSill[0], y: F.y, z: F.cz + F.exitSill[1], nx: F.sx, nz: F.sz, w: 2.96, h: 2.98, box: [-13, 13, F.H, 12], skip: 0.2, alive: () => !IN.ctl && !IN.loading && LOAD.ready() });
  }
  const doorIn = walkDoor(ctx, { id: 'skytower', name: 'מגדל הרקיע', at: sill, out: outN, vis: 3, depth: 1.4, side: 'enter', go: () => { enterInterior('lobby'); } });
  const icall = (id, fn, ...a) => { try { const s2 = ctx.api(id); return s2 && typeof s2[fn] === 'function' ? s2[fn](...a) : undefined; } catch (e) { return undefined; } };
  // הבנייה בצעדים (core/interior_loader.js): interior.js נטען רק כשמתקרבים לדלת, ואחרי היציאה הפנים נשאר בזיכרון
  let IMOD = null;
  const LOAD = createInteriorLoader(ctx, { id: 'skytower', variant: () => (icall('render', 'quality') === 'low' ? 'low' : 'high'),
    build: function* (S) { const m = import('./interior.js'); m.catch(() => {}); yield S.CLOSE; IMOD = yield m; return yield* IMOD.buildTower(S, { ctx, world, G0 }); },
    drop: (V) => IMOD.dropTower(V) });
  const _pos = {}, pose = { x: 0, z: 0, foot: true }; let carHint = false;
  // בכל צעד בחוץ: הטעינה מראש, והדלת
  const Z = farSleep();
  function stepOut(dt) {
    if (Z.skip()) return;
    const P = ctx.api('player'), p = P.positionInto ? P.positionInto(_pos) : P.position();
    if (!p) return;
    const d = Math.hypot(p.x - sill[0], p.z - sill[1]), mode = P.mode();
    LOAD.approach(d); if (d < 60) lookIn();
    front.group.visible = d < 160;
    pose.x = p.x; pose.z = p.z; pose.foot = mode === 'foot';
    doorIn.step(dt, d < 60 ? pose : null);
    front.set(0, doorIn.amount);
    const h = mode === 'drive' && d < 22 && Math.abs(p.kmh || 0) < 6 && !IN.loading;
    if (h !== carHint) { carHint = h; icall('ui', 'prompt', h ? { keys: ['E'], text: 'לצאת מהרכב', sub: 'הכניסה למגדל הרקיע — ברגל, בדלת' } : null); }
    if (doorIn.amount === 0) Z.seen(d);
  }
  async function enterInterior(start = 'lobby') {
    if (IN.ctl || IN.loading) return false;
    if ((icall('police', 'wanted') || 0) > 0) { icall('ui', 'toast', 'לא עכשיו — המשטרה מחפשת אותך', { icon: 'badge' }); return false; }
    IN.loading = true;
    if (icall('player', 'mode') === 'drive') icall('player', 'exit');
    icall('player', 'teleport', doorX, doorZ, headingOf(0, -1));
    icall('player', 'setControlEnabled', false);
    const ov = showOverlay('מגדל הרקיע', start === 'deck' ? 'קומת התצפית · עולים…' : 'הלובי · נכנסים…', 0.1, { quick: LOAD.ready() && !ctx.sync, engine: ctx.engine, row: ['לובי', 'מעלית מהירה', 'תצפית 148'], icon: '🏙', bg: 'radial-gradient(ellipse at 50% 40%,#1d4a6e 0%,#0c2539 55%,#06131f 100%)' });
    const t0 = performance.now();
    try {
      const V = await LOAD.ensure({ onProgress: ov.progress });
      if (!ctx.sync) await ov.shown;
      IN.ctl = V.enter({ ctx, V, start, t0, onExit: () => { IN.ctl = null; LOAD.release(); icall('player', 'teleport', outP.x, outP.z, headingOf(0, 1)); icall('player', 'setControlEnabled', true); } });
      ov.uncover(); await settled(ctx); // הפריימים הראשונים — עוד מאחורי המסך
      ov.close(Math.max(0, 450 - (performance.now() - t0)));
    } catch (e) { warn('הפנים — ' + (e && e.message)); IN.ctl = null; LOAD.fail(e); ov.close(0); icall('player', 'setControlEnabled', true); icall('ui', 'toast', enterSay(e), { icon: 'info' }); }
    IN.loading = false;
    return !!IN.ctl;
  }
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    if (parts.keys) { try { parts.keys.step(dt); } catch (e) { warn('המקשים — ' + (e && e.message)); parts.keys = null; } }
    if (!IN.ctl && !IN.loading) { try { stepOut(dt); } catch (e) { warn('הדלת — ' + (e && e.message)); } }
    if (IN.ctl) { try { IN.ctl.step(dt); front.set(0, IN.ctl ? IN.ctl.doorAmount() : 0); } catch (e) { warn('הפנים — ' + (e && e.message)); } }
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    if (IN.ctl) { try { IN.ctl.frame(night); } catch (e) { warn('הפנים — ' + (e && e.message)); } }
    if (extras) extras.frame(night, t, cam);
    const px = cam ? cam.x : tx, pz = cam ? cam.z : tz;
    const [lx, lz] = toWorld(0, 30);
    const d = Math.hypot(px - lx, pz - lz);
    if (parts.water && parts.water.mesh) parts.water.mesh.visible = d < 1600;
    if (!render) { try { render = ctx.api('render'); } catch (e) { render = null; } }
    const c = render && render.camera ? render.camera() : null, cv = render && render.canvas ? render.canvas() : null;
    // הצללית: כשהמגדל מעבר לטווח הראייה (low) — מוקרנת לתוך הטווח
    let k = 1;
    if (c && c.isPerspectiveCamera) {
      const cp = c.position, dT = Math.hypot(cp.x - tx, cp.z - tz);
      far.on = far.on ? c.far < dT + 300 : c.far < dT + 150;
      if (far.on) k = (c.far * 0.7) / Math.max(dT, 1);
      if (far.on) _far.makeScale(k, k, k).setPosition(cp.x * (1 - k), cp.y * (1 - k), cp.z * (1 - k)); else _far.identity();
    } else far.on = false;
    if (parts.impostor && parts.impostor.mesh) {
      const m = parts.impostor.mesh;
      m.visible = far.on;
      if (far.on) { m.matrix.copy(_far); m.matrixWorldNeedsUpdate = true; }
    }
    if (parts.beacon && parts.beacon.pts) {
      const b = parts.beacon.pts;
      b.visible = night > 0.05; // אורות הצריח — רק כשמחשיך (ביום: בלי קריאת ציור ובלי תוכנית שיידר)
      b.matrix.copy(_far); b.matrixWorldNeedsUpdate = true;
      if (c && c.isPerspectiveCamera && cv) parts.beacon.uPx.value = (k * (render.sceneHeight ? render.sceneHeight() : cv.height)) / (2 * Math.tan(THREE.MathUtils.degToRad(c.fov) / 2));
    }
    if (parts.show && parts.show.frame) {
      parts.show.frame(night, t, cam, d); if (parts.keys) parts.keys.frame();
      if (parts.water && parts.water.mat) { const s = parts.show.glow(); parts.water.mat.uniforms.uShow.value.set(s.x, s.y, s.z, s.w); parts.water.mat.uniforms.uShowCol.value.copy(s.col); }
    }
  };
  // לבדיקות ולממשק
  lm.skytower = {
    wheel: () => (extras && extras.wheel ? extras.wheel() : null), // הגלגל הענק: הפארק מסובב אותו כשעולים (funpark/)
    // הפנים: enter('lobby'|'deck'), exit(), inside(), in() — הבקר (לבדיקות), door() — הדלת בחוץ, sill() — קו הסף
    enter: (start) => enterInterior(start),
    exit: (o) => (IN.ctl ? IN.ctl.exit(o) : false),
    inside: () => !!IN.ctl,
    in: () => IN.ctl,
    door: () => ({ x: doorX, z: doorZ }),
    sill: () => ({ x: sill[0], z: sill[1], out: outN.slice(), open: doorIn.amount }),
    info: () => ({ x: tx, z: tz, ground: G0, height: SKY.H, top: parts.skytower && parts.skytower.top, lake: toWorld(0, 30), view: toWorld(SKY.view[0], SKY.view[1]), heading: headingOf(0, -1), parts: [...done].filter((n) => /^!?(skytower|souk|skylobby|lake|water|beacon|show|impostor|twins|dome|wheel|sail|expo)$/.test(n)), far: far.on, extras: extras ? extras.state() : null }),
    show: () => (parts.show && parts.show.state ? parts.show.state() : null),
    keys: () => parts.keys || null, killShow: () => parts.show && parts.show.kill(), hushShow: (sec) => parts.show && parts.show.hush(sec),
    startShow: (delay) => (parts.show && parts.show.start ? parts.show.start(delay) : false),
    jets: () => (parts.show && parts.show.mesh) || null, // לבדיקות (מחיר הציור של הסילונים)
  };
  return lm;
}

const WATER_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vW;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
// המים: נורמל מאדוות (סכום גלים), פרנל, השמיים, השמש — והמגדל: הקרן המשתקפת נבדקת מול צורה מתחדדת סביב ציר המגדל
// (רדיוס ~30 מ' בבסיס → 4 בראש הנסיגות). בלילה — ההשתקפות של החלונות והפסים, ואור המופע (uShow: עוצמה, מרכז, רדיוס).
const WATER_FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uNight; uniform float uTime; uniform vec3 uSkyTop; uniform vec3 uSkyHor; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uLit; uniform float uGrid[6]; uniform float uGridOn;
uniform vec4 uTower; uniform vec4 uShow; uniform vec3 uShowCol;
varying vec3 vW;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  #include <logdepthbuf_fragment>
  vec2 p = vW.xz;
  float t = uTime;
  vec2 g = vec2(0.0);
  g += vec2(cos(dot(p, vec2(0.21, 0.13)) + t * 1.3), 0.0) * 0.05;
  g += vec2(0.0, cos(dot(p, vec2(-0.11, 0.27)) + t * 1.1)) * 0.05;
  g += vec2(cos(dot(p, vec2(0.53, -0.41)) + t * 2.3), sin(dot(p, vec2(0.37, 0.61)) + t * 2.7)) * 0.025;
  // רטט ליד הסילונים בזמן המופע
  float dS = length(p - uShow.yz);
  g += vec2(sin(dS * 2.2 - t * 9.0)) * 0.05 * uShow.x * (1.0 - smoothstep(0.0, uShow.w, dS));
  vec3 N = normalize(vec3(g.x, 1.0, g.y));
  vec3 V = normalize(vW - cameraPosition);
  vec3 R = reflect(V, N); R.y = abs(R.y);
  float up = clamp(R.y, 0.0, 1.0);
  vec3 sky = mix(uSkyHor, uSkyTop, pow(up, 0.55));
  float sd = max(dot(R, normalize(uSun)), 0.0);
  vec3 refl = sky + uSunCol * pow(sd, 260.0) * 5.0 * (1.0 - uNight);
  // המגדל: הנקודה בקרן שהכי קרובה לציר (במישור)
  vec2 o = vW.xz - uTower.xz; vec2 dxz = R.xz; float l2 = max(dot(dxz, dxz), 1e-5);
  float s = max(-dot(o, dxz) / l2, 0.0);
  vec2 q = o + dxz * s;
  float y = vW.y + R.y * s - uTower.y;
  float rad = mix(30.0, 4.0, clamp(y / uTower.w, 0.0, 1.0)) * step(y, uTower.w + 170.0) * (y > uTower.w ? 0.35 : 1.0);
  float hit = (1.0 - smoothstep(rad * 0.8, rad, length(q))) * step(0.0, y);
  vec3 towerDay = vec3(0.42, 0.50, 0.58) * (0.75 + 0.25 * sin(y * 0.08));
  float win = step(0.62, hh(floor(vec2(atan(q.y, q.x) * 9.0, y / 3.9)))) * uLit * 1.6;
  float band = 1.0 - smoothstep(0.0, 0.7, abs(mod(y, 11.55) - 11.0));
  vec3 towerNight = vec3(0.02, 0.025, 0.035) + (vec3(1.0, 0.82, 0.55) * win * 0.55 + vec3(0.7, 0.85, 1.0) * band * 1.1) * (uGridOn > 0.5 ? uGrid[0] : 1.0);
  refl = mix(refl, mix(towerDay, towerNight, uNight), hit * 0.92);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-V, N), 0.0), 5.0);
  vec3 deep = mix(vec3(0.015, 0.075, 0.105), vec3(0.006, 0.012, 0.02), uNight);
  vec3 c = mix(deep, refl * mix(0.85, 0.35, uNight), clamp(fres * 0.95 + 0.06, 0.0, 1.0));
  // אור המופע על המים
  // המים נשארים כהים: פסי השתקפות רכים לכיוון הצופה, ונצנוץ של הזרקורים על האדוות — לא צבע אחיד
  if (uShow.x > 0.002) {
    float w = uShow.x * (1.0 - smoothstep(0.0, uShow.w, dS)) * mix(0.25, 1.0, uNight), far = 1.0 - smoothstep(50.0, 190.0, length(vW - cameraPosition));
    vec2 vd = normalize(V.xz + vec2(1e-4)); float a = dot(p, vec2(-vd.y, vd.x)), b = dot(p, vd);
    float st = 0.5 + 0.5 * sin(a * 0.9 + g.x * 16.0 + sin(b * 0.33 + t * 0.6) * 1.3); st *= 0.45 + 0.55 * sin(b * 1.9 - t * 1.7 + a * 0.6 + g.y * 20.0) * far; st = max(st, 0.0);
    float sp = max(sin(dot(p, vec2(3.7, 1.9)) + t * 2.1) * sin(dot(p, vec2(-2.3, 4.1)) - t * 1.6) * sin(dot(p, vec2(1.3, -5.2)) + t * 2.9), 0.0); sp = pow(sp, 6.0) * far * smoothstep(0.5, 0.95, hh(floor(p * 0.9)) * (0.75 + 0.25 * sin(t * 1.7 + p.x)));
    c += uShowCol * w * (0.035 + 0.17 * st * st + 1.7 * sp);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const BEACON_VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uNight; uniform float uTime; uniform float uPx;
attribute vec3 aCol; attribute float aSize; attribute float aMode;
varying vec3 vCol; varying float vI;
void main(){
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 1.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  float I = mix(0.25, 1.0, uNight);
  if (aMode < 1.5) I *= step(0.5, fract(uTime * 0.6));                 // אדום בראש — מהבהב
  else if (aMode < 2.5) I *= 0.55 + 0.45 * step(0.5, fract(uTime * 0.6 + 0.5));
  else I *= step(0.93, fract(uTime * 0.8)) * 1.6;                       // הבזק לבן
  vCol = aCol; vI = I;
  float px = aSize * uPx / dist;
  gl_PointSize = I < 0.002 ? 0.0 : clamp(px, 3.0, 48.0);
  vI *= clamp(sqrt(px / 3.0), 0.5, 1.0);
}`;
const BEACON_FRAG = /* glsl */`
#include <logdepthbuf_pars_fragment>
varying vec3 vCol; varying float vI;
void main(){
  #include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 4.0), halo = exp(-r2 * 1.6) * 0.4;
  gl_FragColor = vec4(vCol * (core * 1.8 + halo) * vI + core * core * 0.3 * vI, 1.0);
}`;

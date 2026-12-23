// הרכבל מההר לעיר (מכונה 38, r3-cablecar) — המתכנן המשותף. בלי three, בלי DOM: אותו קוד רץ בעיר (הציור והנסיעה), במפה,
// ב-F4, בעולם (POI ושטחים בלי עצים) ובבדיקות. הכול נגזר מ-world.json ומהקרקע (terrain.js), דטרמיניסטי:
//   · שתי תחנות — עליונה ליד התצפית בגבעות (hills_lookout), תחתונה בפינה הצפון־מזרחית של פארק העיר, ליד תחנת הרכבת "תחנת הפארק".
//   · קו ישר בתוכנית; העמודים (מגדלי פלדה) מוצבים אך ורק על קרקע פנויה — לא על כביש ולא על בניין (ולא על כיכר/אתר/מסילה);
//     כל עמוד מחפש את המקום הפנוי הקרוב ביותר לאורך הקו (ואז הצידה).
//   · גובה הכבל נפתר כך שהקרון (תלוי 3.9 מ' מתחת לכבל) עובר מעל הקרקע, הבניינים והכבישים עם מרווח; בין עמודים — שקיעה טבעית.
//   · שני כבלים מקבילים (עולה/יורד), 8 קרונות בלולאה אחת; בתחנה הם מאטים (תא נוסעים שזוחל), בקו — מהירים.
// במשחק הקודם (074zz9_isl6_cable.js ISL6CAB / 019h4_ISL17_gondola.js): לולאה אחת של 10 תאים, כרטיס 20 לתחנה, סגור 00:00–06:00.
// כאן: אותו כרטיס (₪20) ואותן שעות; 8 קרונות במקום 10 (הקו הישן היה 183 מ', הקו החדש 1.2 ק"מ — 8 קרונות עם מרווח ~57 שנ').
import { heightAt } from './terrain.js';
import { hypot2 } from './hypot.js';

export const CABLE = {
  id: 'cablecar',
  name: 'הרכבל',
  fare: 20,                 // ₪ לנסיעה — כמו במשחק הקודם (ISL6CAB.FARE)
  closeFrom: 0, closeTo: 6, // שעות סגירה (שעון המשחק) — כמו במשחק הקודם (ISL17: 00:00–06:00)
  cabins: 8,
  speed: 6.5,               // מ'/ש בקו
  crawl: 1.1,               // מ'/ש בתחנה
  zone: 30,                 // אורך אזור התחנה (מ') מהגלגל אל הקו: האטה בין zone ל-zone-12
  zoneSlow: 18,
  gauge: 6,                 // מרחק בין שני הכבלים
  R: 3,                     // רדיוס הגלגל בתחנה
  top: [3461, 539],         // מרכז הגלגל — התחנה העליונה (בתוך כיכר התצפית)
  bottom: [2784, 1560],     // מרכז הגלגל — התחנה התחתונה (פארק העיר)
  ropeAbove: 4.1,           // גובה הכבל מעל רצפת התחנה (רצפת הקרון ברום הרציף)
  hang: 3.9,                // כמה הקרון תלוי מתחת לכבל
  hallBack: 9, hallFront: 31, hallHalf: 8.5, // אולם התחנה לאורך הציר a: [-hallBack, hallFront], רוחב ±hallHalf
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- גאומטריה ----------
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1);
  return hypot2(px - ax - dx * t, pz - az - dz * t);
}
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
function polyDist(x, z, poly) { // מרחק מהמצולע (0 בפנים)
  if (inPoly(x, z, poly)) return 0;
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]));
  return d;
}

const CACHE = new WeakMap();

// מכין סביבת מכשולים סביב הקו: כבישים (עם חצי רוחב), בניינים, שטחים, מסילה — רק מה שבמסדרון
function obstacles(world, corridor) {
  const [x0, z0, x1, z1] = corridor;
  const inBox = (x, z, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
  const classes = (world.roads && world.roads.classes) || {};
  const roads = [];
  for (const e of (world.roads && world.roads.edges) || []) {
    const pts = e.pts;
    if (!pts || pts.length < 2) continue;
    const hw = ((classes[e.cls] && classes[e.cls].width) || 8) / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!inBox(a[0], a[1], 60) && !inBox(b[0], b[1], 60)) continue;
      roads.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], hw, bridge: !!e.bridge, id: e.id });
    }
  }
  const blds = [];
  for (const b of world.buildings || []) {
    const p = b.poly;
    if (!p || p.length < 3) continue;
    let any = false;
    for (const q of p) if (inBox(q[0], q[1], 40)) { any = true; break; }
    if (!any) continue;
    let cx = 0, cz = 0;
    for (const q of p) { cx += q[0]; cz += q[1]; }
    blds.push({ poly: p, h: b.h || 6, cx: cx / p.length, cz: cz / p.length, id: b.id });
  }
  const areas = [];
  for (const a of world.areas || []) {
    if (!a.poly || !/^(plaza|site|airfield|runway|taxiway|apron|yard|parking|infield|pier|breakwater)$/.test(a.kind)) continue;
    if (a.poly.some((q) => inBox(q[0], q[1], 40))) areas.push({ id: a.id, poly: a.poly, kind: a.kind });
  }
  const rail = [];
  const loop = world.rail && world.rail.loop;
  if (loop) for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; if (inBox(a[0], a[1], 60) || inBox(b[0], b[1], 60)) rail.push([a[0], a[1], b[0], b[1]]); }
  return { roads, blds, areas, rail };
}

// ---------- התכנון ----------
export function planCablecar(world, opts = {}) {
  if (world && CACHE.has(world) && !opts.fresh) return CACHE.get(world);
  const C = Object.assign({}, CABLE, opts.cfg || {});
  const [tx, tz] = C.top, [bx, bz] = C.bottom;
  const L0 = Math.hypot(bx - tx, bz - tz);
  const u = [(bx - tx) / L0, (bz - tz) / L0];      // כיוון הקו: מהעליונה לתחתונה
  const nrm = [-u[1], u[0]];                        // ימין (במערכת X מזרחה, Z דרומה)
  const heading = (Math.atan2(u[0], -u[1]) + Math.PI * 2) % (Math.PI * 2);
  const O = world ? obstacles(world, [Math.min(tx, bx) - 150, Math.min(tz, bz) - 150, Math.max(tx, bx) + 150, Math.max(tz, bz) + 150]) : { roads: [], blds: [], areas: [], rail: [] };

  // תחנה: מסגרת מקומית (a — לאורך הקו הרחק מהתחנה אל הקו, b — לרוחב)
  const mkStation = (id, name, x, z, sgn) => {
    const ax = u[0] * sgn, az = u[1] * sgn; // a לכיוון הקו
    const bxv = -az, bzv = ax;               // b
    const W = (a, b) => [x + ax * a + bxv * b, z + az * a + bzv * b];
    const poly = [W(-C.hallBack, -C.hallHalf), W(C.hallFront, -C.hallHalf), W(C.hallFront, C.hallHalf), W(-C.hallBack, C.hallHalf)];
    let gmax = -1e9, gmin = 1e9;
    for (let a = -C.hallBack; a <= C.hallFront; a += 4) for (let b = -C.hallHalf; b <= C.hallHalf; b += 4) { const p = W(a, b), h = heightAt(p[0], p[1]); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
    const floor = Math.round((gmax + 0.3) * 10) / 10;
    return { id, name, x, z, a: [ax, az], b: [bxv, bzv], W, poly, floor, gmin, gmax, rope: floor + C.ropeAbove, heading: (Math.atan2(ax, -az) + Math.PI * 2) % (Math.PI * 2) };
  };
  const top = mkStation('cablecar_top', 'הרכבל — התחנה העליונה (התצפית)', tx, tz, +1);
  const bottom = mkStation('cablecar_bottom', 'הרכבל — התחנה התחתונה (פארק העיר)', bx, bz, -1);

  // הכניסה (נקודת ההגעה של המקום): מול הרמפה בקצה הקדמי של האולם
  const frontDoor = (st) => { const p = st.W(C.hallFront + 9, 0); return { x: p[0], z: p[1] }; };

  // ---------- עמודים ----------
  const roadClear = (x, z, r) => { for (const s of O.roads) { if (segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.hw + 3.5 + r) return false; } return true; };
  const bldClear = (x, z, r) => { for (const b of O.blds) { if (polyDist(x, z, b.poly) < 3 + r) return false; } return true; };
  const areaClear = (x, z, r) => { for (const a of O.areas) if (polyDist(x, z, a.poly) < r) return false; return true; };
  const railClear = (x, z, r) => { for (const s of O.rail) if (segDist(x, z, s[0], s[1], s[2], s[3]) < 14 + r) return false; return true; };
  const stationClear = (x, z, r) => { for (const st of [top, bottom]) if (polyDist(x, z, st.poly) < 10 + r) return false; return true; };
  const free = (x, z, r) => heightAt(x, z) > 1.5 && roadClear(x, z, r) && bldClear(x, z, r) && areaClear(x, z, r) && railClear(x, z, r) && stationClear(x, z, r);

  const L = L0; // לאורך הקו הישר מהעליונה (s=0) לתחתונה (s=L)
  const exitTop = C.hallFront, exitBot = L - C.hallFront;
  const nP = Math.max(2, Math.round((exitBot - exitTop - 120) / 168));
  const s0 = exitTop + 58, s1 = exitBot - 66;
  const pyl = [];
  const R_P = 5.5;
  for (let k = 0; k < nP; k++) {
    const sIdeal = nP === 1 ? (s0 + s1) / 2 : s0 + ((s1 - s0) * k) / (nP - 1);
    let best = null;
    for (let o = 0; o <= 70; o += 2) for (const so of o ? [o, -o] : [0]) {
      const s = sIdeal + so;
      if (pyl.length && s - pyl[pyl.length - 1].s < 95) continue;
      for (const l of [0, 2.5, -2.5, 5, -5, 8, -8, 11, -11]) {
        const x = tx + u[0] * s + nrm[0] * l, z = tz + u[1] * s + nrm[1] * l;
        const cost = Math.abs(so) + Math.abs(l) * 3;
        if ((!best || cost < best.cost) && free(x, z, R_P)) best = { s, l, x, z, cost };
      }
      if (best && best.cost <= o) break;
    }
    if (!best) { const x = tx + u[0] * sIdeal, z = tz + u[1] * sIdeal; best = { s: sIdeal, l: 0, x, z, cost: 1e9, blocked: true }; }
    pyl.push({ s: best.s, l: best.l, x: best.x, z: best.z, ground: heightAt(best.x, best.z), blocked: !!best.blocked });
  }

  // צמתי הקו (בתוכנית): יציאת אולם עליון, העמודים, כניסת אולם תחתון
  const at = (s, l = 0) => [tx + u[0] * s + nrm[0] * l, tz + u[1] * s + nrm[1] * l];
  const nodes = [{ s: 0, l: 0, hall: true }, { s: exitTop, l: 0, hall: true }];
  for (const p of pyl) nodes.push({ s: p.s, l: p.l, pylon: p });
  nodes.push({ s: exitBot, l: 0, hall: true }, { s: L, l: 0, hall: true });
  for (const n of nodes) { const p = at(n.s, n.l); n.x = p[0]; n.z = p[1]; n.ground = heightAt(n.x, n.z); }
  // אורך הקו בפועל (מצולע)
  let acc = 0;
  nodes[0].S = 0;
  for (let i = 1; i < nodes.length; i++) { acc += Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].z - nodes[i - 1].z); nodes[i].S = acc; }
  const LS = acc; // אורך המצולע

  // ---------- גובה הכבל: פותרים גבהי עמודים ----------
  const sagOf = (span) => (span < 45 ? 0 : 0.014 * span);
  const CL_T = 14, CL_B = 9, CL_ST = 4.6; // מרווחים: קרקע, בניין; בקצה התחנה — קרוב לקרקע (רצפת הקרון עוד ~0.7 מ' מעל הרציף)
  const roadsNear = (x, z) => { for (const s of O.roads) if (segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.hw + 2) return true; return false; };
  // מה הכבל חייב לעבור מעליו בנקודה (x, z) במרחק S מהעליונה/התחתונה: הקרקע + מרווח, או בניין + מרווח
  function need(x, z, S) {
    const dSt = Math.min(S, LS - S);
    const cl = CL_ST + (CL_T - CL_ST) * smooth(30, 150, dSt);
    let req = heightAt(x, z) + cl;
    for (const b of O.blds) {
      if (Math.abs(b.cx - x) > 60 || Math.abs(b.cz - z) > 60) continue;
      if (polyDist(x, z, b.poly) < 5) req = Math.max(req, heightAt(b.cx, b.cz) + b.h + CL_B);
    }
    if (roadsNear(x, z)) req = Math.max(req, heightAt(x, z) + 13);
    return req;
  }
  const ys = nodes.map((n) => (n.hall ? (n.s < L / 2 ? top.rope : bottom.rope) : n.ground + 16));
  const span = (i) => nodes[i + 1].S - nodes[i].S;
  const yAt = (i, t) => ys[i] + (ys[i + 1] - ys[i]) * t - sagOf(span(i)) * 4 * t * (1 - t);
  let unsolved = 0;
  const needs = []; // need() לכל נקודת בדיקה — לא תלוי בגבהים, מחושב רק בסיבוב הראשון (r4-load)
  for (let it = 0; it < 500; it++) {
    let worst = 0;
    unsolved = 0;
    let ni = 0;
    for (let i = 0; i + 1 < nodes.length; i++) {
      const A = nodes[i], B = nodes[i + 1], sp = span(i);
      const n = Math.max(2, Math.ceil(sp / 4));
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
        for (const off of [-C.gauge / 2, 0, C.gauge / 2]) {
          if (ni === needs.length) needs.push(need(x + nrm[0] * off, z + nrm[1] * off, A.S + sp * t));
          const d = needs[ni++] - yAt(i, t);
          if (d <= 0.01) continue;
          const wa = A.hall ? 0 : 1 - t, wb = B.hall ? 0 : t, q = wa * wa + wb * wb;
          if (q < 1e-6) { unsolved++; continue; }
          worst = Math.max(worst, d);
          ys[i] += (d * wa / q) * 1.03; ys[i + 1] += (d * wb / q) * 1.03;
        }
      }
    }
    // שיפוע מרבי 0.62 בין צמתים, ועמוד לא נמוך מ-13 מ' מעל הקרקע
    for (let i = 0; i < nodes.length; i++) if (!nodes[i].hall) ys[i] = Math.max(ys[i], nodes[i].ground + 13);
    for (let i = 0; i + 1 < nodes.length; i++) {
      const sp = span(i), dy = ys[i + 1] - ys[i], lim = 0.62 * sp;
      if (dy > lim && !nodes[i].hall) ys[i] += dy - lim;
      else if (dy < -lim && !nodes[i + 1].hall) ys[i + 1] += -dy - lim;
    }
    if (worst < 0.02) break;
  }
  for (let i = 0; i < nodes.length; i++) nodes[i].y = ys[i];
  pyl.forEach((p) => { const n = nodes.find((q) => q.pylon === p); p.top = n.y; p.S = n.S; p.h = n.y - p.ground; });
  // עמוד מהשורה הראשונה והאחרונה — תיקון: צמתי האולם מקבלים את גובה רצפת התחנה
  nodes[0].y = nodes[1].y = top.rope; nodes[nodes.length - 1].y = nodes[nodes.length - 2].y = bottom.rope;

  // ---------- דגימה צפופה של הציר (כל ~2 מ'): מיקום, כיוון, גובה ----------
  const STEP = 2;
  const nS = Math.ceil(LS / STEP);
  const dx = new Float32Array(nS + 1), dz = new Float32Array(nS + 1), dy = new Float32Array(nS + 1), nx = new Float32Array(nS + 1), nz = new Float32Array(nS + 1);
  let seg = 0;
  for (let i = 0; i <= nS; i++) {
    const S = Math.min(LS, i * STEP);
    while (seg + 2 < nodes.length && S > nodes[seg + 1].S) seg++;
    const A = nodes[seg], B = nodes[seg + 1];
    const t = clamp((S - A.S) / (B.S - A.S || 1), 0, 1);
    dx[i] = A.x + (B.x - A.x) * t; dz[i] = A.z + (B.z - A.z) * t;
    dy[i] = A.y + (B.y - A.y) * t - sagOf(B.S - A.S) * 4 * t * (1 - t);
    const sx = B.x - A.x, sz = B.z - A.z, sl = Math.hypot(sx, sz) || 1;
    nx[i] = -sz / sl; nz[i] = sx / sl;
  }
  // החלקה קלה של הנורמלים (מצולע עם כיפופים קטנים בעמודים)
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < nS; i++) { nx[i] = (nx[i - 1] + nx[i] * 2 + nx[i + 1]) / 4; nz[i] = (nz[i - 1] + nz[i] * 2 + nz[i + 1]) / 4; const l = Math.hypot(nx[i], nz[i]) || 1; nx[i] /= l; nz[i] /= l; }
  const sampleLine = (S, out) => {
    const f = clamp(S, 0, LS) / STEP, i = Math.min(nS - 1, Math.floor(f)), t = f - i;
    out.x = dx[i] + (dx[i + 1] - dx[i]) * t; out.z = dz[i] + (dz[i + 1] - dz[i]) * t; out.y = dy[i] + (dy[i + 1] - dy[i]) * t;
    out.nx = nx[i] + (nx[i + 1] - nx[i]) * t; out.nz = nz[i] + (nz[i + 1] - nz[i]) * t;
    const l = Math.hypot(out.nx, out.nz) || 1; out.nx /= l; out.nz /= l;
    out.dx = out.nz; out.dz = -out.nx; // כיוון הקו (מהעליונה לתחתונה)
    out.slope = (dy[i + 1] - dy[i]) / STEP;
    return out;
  };

  // ---------- הלולאה והתזמון ----------
  // הלולאה: d∈[0,LS] יורד בכבל "ימין" (b=+gauge/2) מהעליונה לתחתונה, חצי עיגול בתחתונה, עולה בכבל "שמאל", חצי עיגול בעליונה.
  const R = C.R, ARC = Math.PI * R, LOOP = 2 * LS + 2 * ARC;
  const crawlAt = (a) => smooth(C.zoneSlow - 0, C.zone, a); // 0 — זוחל · 1 — מהיר
  const speedAt = (d) => {
    let a = 0;
    if (d < LS) a = Math.min(d, LS - d);
    else if (d >= LS + ARC && d < 2 * LS + ARC) { const e = d - LS - ARC; a = Math.min(e, LS - e); }
    return C.crawl + (C.speed - C.crawl) * crawlAt(a);
  };
  const NT = Math.ceil(LOOP / 0.5);
  const Tcum = new Float64Array(NT + 1);
  for (let i = 1; i <= NT; i++) { const d0 = (i - 1) * 0.5, d1 = Math.min(LOOP, i * 0.5); Tcum[i] = Tcum[i - 1] + (d1 - d0) / speedAt((d0 + d1) / 2); }
  const TTOT = Tcum[NT];
  const dOfTau = (tau) => {
    tau = ((tau % TTOT) + TTOT) % TTOT;
    let lo = 0, hi = NT;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Tcum[m] <= tau) lo = m; else hi = m; }
    const f = (tau - Tcum[lo]) / (Tcum[hi] - Tcum[lo] || 1);
    return (lo + f) * 0.5;
  };
  const ls = {};
  // מיקום הקרון לפי מרחק הלולאה d. out: x,y,z, heading (כיוון התנועה), a (מרחק מהתחנה לאורך הקו, שלילי = בקשת), st: 'top'|'bottom'|null, side
  function poseAt(d, out = {}) {
    d = ((d % LOOP) + LOOP) % LOOP;
    let S, off, head, st = null, a = 99;
    if (d < LS) { // יורד, ימין
      S = d; off = C.gauge / 2; head = 0; a = Math.min(S, LS - S); st = S < LS - S ? 'top' : 'bottom';
      sampleLine(S, ls);
      out.x = ls.x + ls.nx * off; out.z = ls.z + ls.nz * off; out.y = ls.y; out.hx = ls.dx; out.hz = ls.dz; out.arr = st === 'bottom'; out.slope = ls.slope;
    } else if (d < LS + ARC) { // קשת תחתונה: מימין לשמאל
      const ph = (d - LS) / R; // 0..π
      sampleLine(LS, ls);
      const cx = ls.x, cz = ls.z, ex = ls.dx, ez = ls.dz; // ex: כיוון הקו (אל התחתונה) — בקשת ממשיכים קדימה ואז חוזרים
      const c = Math.cos(ph), s = Math.sin(ph);
      const px = ls.nx * (R * c) + ex * (R * s), pz = ls.nz * (R * c) + ez * (R * s);
      out.x = cx + px; out.z = cz + pz; out.y = ls.y;
      out.hx = -ls.nx * s + ex * c; out.hz = -ls.nz * s + ez * c; st = 'bottom'; a = -1; out.arr = false; out.slope = 0;
    } else if (d < 2 * LS + ARC) { // עולה, שמאל
      const e = d - LS - ARC; S = LS - e; off = -C.gauge / 2; a = Math.min(e, LS - e); st = e < LS - e ? 'bottom' : 'top';
      sampleLine(S, ls);
      out.x = ls.x + ls.nx * off; out.z = ls.z + ls.nz * off; out.y = ls.y; out.hx = -ls.dx; out.hz = -ls.dz; out.arr = st === 'top'; out.slope = -ls.slope;
    } else { // קשת עליונה: משמאל לימין
      const ph = (d - 2 * LS - ARC) / R;
      sampleLine(0, ls);
      const c = Math.cos(ph), s = Math.sin(ph);
      const px = -ls.nx * (R * c) - ls.dx * (R * s), pz = -ls.nz * (R * c) - ls.dz * (R * s);
      out.x = ls.x + px; out.z = ls.z + pz; out.y = ls.y;
      out.hx = ls.nx * s - ls.dx * c; out.hz = ls.nz * s - ls.dz * c; st = 'top'; a = -1; out.arr = false; out.slope = 0;
    }
    out.heading = (Math.atan2(out.hx, -out.hz) + Math.PI * 2) % (Math.PI * 2);
    out.a = a; out.st = st; out.d = d;
    out.speed = speedAt(d);
    // דלתות: פתוחות לאורך הרציף (a ∈ [3,16]) בקטע הישר, בכניסה ובחוץ
    out.door = a > 0 ? smooth(2, 4.5, a) * (1 - smooth(14, 17, a)) : 0;
    return out;
  }
  const phase = (i) => (i * TTOT) / C.cabins;
  // מיקום הקרון i בזמן t (שניות)
  function cabinAt(i, t, out = {}) { out.i = i; return poseAt(dOfTau(t + phase(i)), out); }

  // ---------- מידע לשאר המערכות ----------
  const poi = [
    { id: top.id, kind: 'place', name: 'הרכבל — התחנה העליונה', x: round1(frontDoor(top).x), z: round1(frontDoor(top).z), heading: round3((top.heading + Math.PI) % (Math.PI * 2)), cablecar: true },
    { id: bottom.id, kind: 'place', name: 'הרכבל — התחנה התחתונה', x: round1(frontDoor(bottom).x), z: round1(frontDoor(bottom).z), heading: round3((bottom.heading + Math.PI) % (Math.PI * 2)), cablecar: true },
  ];
  // שטחים בלי עצים: האולם והרמפה בחזית + שוליים (5 מ'), ועמודים; בתצפית גם החניה
  const keepOut = [top, bottom].map((st) => [st.W(-C.hallBack - 5, -C.hallHalf - 5), st.W(C.hallFront + 19, -C.hallHalf - 5), st.W(C.hallFront + 19, C.hallHalf + 5), st.W(-C.hallBack - 5, C.hallHalf + 5)].map((p) => [round1(p[0]), round1(p[1])]));
  keepOut.push([[3420, 580], [3482, 580], [3482, 598], [3420, 598]]); // החניה בתצפית
  for (const p of pyl) { const r = 7; keepOut.push([[p.x - r, p.z - r], [p.x + r, p.z - r], [p.x + r, p.z + r], [p.x - r, p.z + r]]); }
  // רצועה בלי עצים לאורך הקו? העצים נמוכים מהכבל (מרווח 14 מ') — לא צריך.
  // קו הכבל למפה: מרכז הציר (תחנה עליונה → עמודים → תחתונה)
  const mapLine = nodes.map((n) => [round1(n.x), round1(n.z)]);
  // הרצועות להצבת חניה/רחבות
  const plan = {
    C, top, bottom, u, nrm, heading, L: LS, L0, pylons: pyl, nodes, loop: LOOP, arc: ARC, R, ttot: TTOT, phase,
    poseAt, cabinAt, dOfTau, speedAt, sampleLine, mapLine, poi, keepOut, frontDoor,
    ropeAt: (S, off = 0, out = {}) => { sampleLine(S, ls); out.x = ls.x + ls.nx * off; out.z = ls.z + ls.nz * off; out.y = ls.y; return out; },
    isOpen: (hours) => !(hours >= C.closeFrom && hours < C.closeTo),
    stats: () => ({ length: Math.round(LS), pylons: pyl.length, maxPylon: Math.round(Math.max(...pyl.map((p) => p.h))), loop: Math.round(LOOP), ttot: Math.round(TTOT), headway: Math.round(TTOT / C.cabins), blocked: pyl.filter((p) => p.blocked).length }),
  };
  if (world) CACHE.set(world, plan);
  return plan;
}
const round1 = (v) => Math.round(v * 10) / 10;
const round3 = (v) => Math.round(v * 1000) / 1000;

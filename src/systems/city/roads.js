// הכבישים: רצועה לכל קשת (חתוכה בצמתים), פוליגון צומת אמיתי עם פינות מעוגלות (בשיטה של streets-gl: חיתוך שולי
// הכבישים השכנים → מרחק החיתוך לכל כביש → פוליגון), כיכרות עם אי מרכזי, מדרכות ואבני שפה, סימוני נתיבים, מעברי חצייה,
// קווי עצירה ומיקומי הרמזורים. הגבהים: הקרקע (heightAt) או סיפון הגשר (bridges.deckY).
import { col, hash1 } from './geo.js';
import { K } from './materials.js';

export const ROAD_LIFT = 0.1;     // הכביש מעל הקרקע
export const CURB_H = 0.15;       // גובה המדרכה מעל הכביש

const C = {
  asphalt: col('#34373B'), asphaltHw: col('#3A3D41'), asphaltLane: col('#3b3a39'),
  pavers: col('#BDB6A8'), curb: col('#D6D0C3'), stone: col('#CDBB98'), concrete: col('#B8B3AA'), grass: col('#6F9A4E'),
  dirt: col('#A08A68'), white: col('#EDEDE6', 1.05), yellow: col('#F2C230'), red: col('#C8312B'),
};

// פרמטרים לכל סוג כביש (width מ-classes; sw = רוחב מדרכה)
function profileOf(cls, width, district) {
  const hw = width / 2;
  if (cls === 'highway') return { hw, sw: 0, shoulder: true, surf: K.ASPHALT, color: C.asphaltHw };
  if (cls === 'avenue') return { hw, sw: district === 'downtown' ? 4.6 : 3.6, surf: K.ASPHALT, color: C.asphalt };
  if (cls === 'street') return { hw, sw: district === 'downtown' ? 3.6 : district === 'hills' || district === 'rural' ? 1.6 : 2.6, surf: K.ASPHALT, color: C.asphalt };
  if (cls === 'lane') {
    if (district === 'oldtown' || district === 'island') return { hw, sw: 0, surf: K.STONE, color: C.stone, alley: true };
    return { hw, sw: district === 'rural' || district === 'hills' ? 0 : 1.4, surf: K.ASPHALT, color: C.asphaltLane };
  }
  return { hw, sw: 0, surf: K.DIRT, color: C.dirt };
}

const rot = (x, z) => [-z, x]; // ימין לכיוון הנסיעה (ראו הערה ב-index.js)

function polyLen(pts) {
  let L = 0;
  const s = [0];
  for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push(L); }
  return { L, s };
}
// נקודה וכיוון במרחק d לאורך הקו
function at(pts, arcS, d) {
  const L = arcS[arcS.length - 1];
  d = Math.max(0, Math.min(L, d));
  let i = 1;
  while (i < arcS.length - 1 && arcS[i] < d) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = arcS[i] - arcS[i - 1] || 1e-6;
  const t = (d - arcS[i - 1]) / seg;
  const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, tx, tz];
}
function intersect(px, pz, dx, dz, qx, qz, ex, ez) {
  const den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-4) return null;
  const t = ((qx - px) * ez - (qz - pz) * ex) / den;
  const s = ((qx - px) * dz - (qz - pz) * dx) / den;
  return [t, s];
}
function bez(a, c, b, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/**
 * מכין את רשת הכבישים: פרופיל לכל קשת, החיתוכים בצמתים, דגימות לאורך כל קשת.
 * env: { H, district(x,z) → id, deckY(edge, s) | null, isWater }
 */
export function prepareRoads(world, env) {
  const R = world.roads;
  const classes = R.classes || {};
  const nodes = R.nodes, edges = R.edges;
  const E = edges.map((e) => {
    const pts = e.pts && e.pts.length >= 2 ? e.pts : [[nodes[e.a].x, nodes[e.a].z], [nodes[e.b].x, nodes[e.b].z]];
    const { L, s } = polyLen(pts);
    const mid = at(pts, s, L / 2);
    const dist = env.district(mid[0], mid[1]);
    const width = (classes[e.cls] && classes[e.cls].width) || 10;
    const pr = profileOf(e.cls, width, dist);
    if (e.bridge) { pr.sw = Math.min(pr.sw, 2.4); if (e.cls === 'highway') pr.sw = 0; }
    if (e.tag === 'racetrack') { pr.sw = 0; pr.race = true; }
    if (e.tag === 'promenade') pr.sw = Math.max(pr.sw, 5);
    return { e, pts, arcS: s, L, dist, ...pr, trimA: 0, trimB: 0, tanA: null, tanB: null, marginA: 0, marginB: 0, xwA: false, xwB: false, samples: null };
  });
  // הקשרים בכל צומת
  const inc = nodes.map(() => []);
  E.forEach((q, i) => {
    const d = Math.min(14, q.L / 2);
    const p0 = q.pts[0], pA = at(q.pts, q.arcS, d);
    const p1 = q.pts[q.pts.length - 1], pB = at(q.pts, q.arcS, q.L - d);
    let ax = pA[0] - p0[0], az = pA[1] - p0[1]; let l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    let bx = pB[0] - p1[0], bz = pB[1] - p1[1]; l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
    inc[q.e.a].push({ ei: i, end: 0, dx: ax, dz: az, ang: Math.atan2(az, ax) });
    inc[q.e.b].push({ ei: i, end: 1, dx: bx, dz: bz, ang: Math.atan2(bz, bx) });
  });
  const J = nodes.map((n, ni) => {
    const list = inc[ni].sort((a, b) => a.ang - b.ang);
    let type = 'junction';
    if (n.kind === 'roundabout') type = 'round';
    else if (list.length === 1) type = 'end';
    else if (list.length === 2) {
      const [a, b] = list, qa = E[a.ei], qb = E[b.ei];
      const straight = a.dx * b.dx + a.dz * b.dz < -0.55; // הכיוונים כמעט מנוגדים
      if (straight && Math.abs(qa.hw - qb.hw) < 0.5 && Math.abs(qa.sw - qb.sw) < 0.5 && !n.signal) type = 'smooth';
    } else if (list.length === 0) type = 'none';
    return { n, ni, list, type, R: 0, island: n.r || 0, corners: [] };
  });
  // חיתוך הכבישים בצמתים
  for (const j of J) {
    const L = j.list;
    if (j.type === 'none' || j.type === 'end' || j.type === 'smooth') continue;
    const cx = j.n.x, cz = j.n.z;
    const trims = L.map(() => 0);
    const trimsO = L.map(() => 0);
    if (j.type === 'round') {
      let maxW = 0;
      for (const it of L) maxW = Math.max(maxW, E[it.ei].hw * 2);
      const rw = Math.max(7, Math.min(10, maxW * 0.62));
      j.R = j.island + rw;
      for (let k = 0; k < L.length; k++) {
        const hw = E[L[k].ei].hw;
        trims[k] = Math.sqrt(Math.max(0, (j.R + 1.5) ** 2 - hw * hw)) + 2.5;
      }
    } else {
      for (let k = 0; k < L.length; k++) {
        const a = L[k], b = L[(k + 1) % L.length];
        if (L.length < 2) break;
        const qa = E[a.ei], qb = E[b.ei];
        const [ra0, ra1] = rot(a.dx, a.dz), [rb0, rb1] = rot(b.dx, b.dz);
        // כביש: שול ימין של a (פונה ל-b) מול שול שמאל של b
        for (const [extra, arr] of [[0, trims], [1, trimsO]]) {
          const wa = qa.hw + (extra ? qa.sw : 0), wb = qb.hw + (extra ? qb.sw : 0);
          const hit = intersect(cx + ra0 * wa, cz + ra1 * wa, a.dx, a.dz, cx - rb0 * wb, cz - rb1 * wb, b.dx, b.dz);
          const cross = a.dx * b.dz - a.dz * b.dx; // >0 — הזווית בין a ל-b קטנה מ-180
          if (hit && cross > 0.05) {
            arr[k] = Math.max(arr[k], Math.min(45, hit[0]));
            arr[(k + 1) % L.length] = Math.max(arr[(k + 1) % L.length], Math.min(45, hit[1]));
          }
        }
      }
    }
    for (let k = 0; k < L.length; k++) {
      const it = L[k], q = E[it.ei];
      let t = Math.max(trims[k], trimsO[k] - 1.2, q.hw * 0.7);
      let margin = 0.6;
      const xw = j.type === 'junction' && L.length >= 3 && (q.e.cls === 'avenue' || q.e.cls === 'street') && !q.alley &&
        (j.n.signal || hash1(j.ni * 13 + k) < 0.45);
      if (xw) margin = 4.6;
      t = Math.min(t + margin, q.L * 0.45);
      if (it.end === 0) { q.trimA = t; q.marginA = margin; q.xwA = xw; } else { q.trimB = t; q.marginB = margin; q.xwB = xw; }
    }
  }
  // דגימה של כל רצועה: נקודות כל ≤6 מ' בין החיתוכים
  for (const q of E) {
    const s0 = q.trimA, s1 = q.L - q.trimB;
    if (s1 - s0 < 0.5) { q.samples = []; continue; }
    const ss = [s0];
    for (let i = 1; i < q.arcS.length - 1; i++) if (q.arcS[i] > s0 + 0.5 && q.arcS[i] < s1 - 0.5) ss.push(q.arcS[i]);
    ss.push(s1);
    const out = [];
    for (let i = 0; i < ss.length - 1; i++) {
      const a = ss[i], b = ss[i + 1];
      const nseg = Math.max(1, Math.ceil((b - a) / (q.e.cls === 'highway' || q.e.cls === 'avenue' || q.e.bridge ? 6 : 10)));
      for (let k = 0; k < nseg; k++) out.push(a + ((b - a) * k) / nseg);
    }
    out.push(s1);
    q.samples = out.map((s) => {
      const p = at(q.pts, q.arcS, s);
      // כיוון מוחלק: ממוצע סביב הנקודה
      const pa = at(q.pts, q.arcS, Math.max(0, s - 2)), pb = at(q.pts, q.arcS, Math.min(q.L, s + 2));
      let tx = pb[0] - pa[0], tz = pb[1] - pa[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const dy = env.deckY(q, s);
      return { s, x: p[0], z: p[1], tx, tz, deck: dy };
    });
  }
  // חיבורים חלקים (2 קשתות באותו רוחב): כיוון משותף בנקודת החיבור
  for (const j of J) {
    if (j.type !== 'smooth') continue;
    const [a, b] = j.list;
    const qa = E[a.ei], qb = E[b.ei];
    // הכיוון "החוצה" של a ושל b — הממוצע של a ו-(-b)
    let mx = a.dx - b.dx, mz = a.dz - b.dz; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const setEnd = (q, end, sign) => {
      if (!q.samples.length) return;
      const smp = end === 0 ? q.samples[0] : q.samples[q.samples.length - 1];
      smp.tx = mx * sign; smp.tz = mz * sign;
      smp.x = j.n.x; smp.z = j.n.z;
    };
    // עבור a: הכיוון החוצה הוא m; ברצועה הכיוון הוא a→b של הקשת: בקצה 0 — אותו כיוון, בקצה 1 — הפוך
    setEnd(qa, a.end, a.end === 0 ? 1 : -1);
    setEnd(qb, b.end, b.end === 0 ? -1 : 1);
  }
  // מצב הקצוות לכל הקשרים (נקודה וכיוון החוצה מהצומת)
  for (const j of J) {
    for (const it of j.list) {
      const q = E[it.ei];
      if (!q.samples.length) { it.ok = false; continue; }
      const smp = it.end === 0 ? q.samples[0] : q.samples[q.samples.length - 1];
      const sign = it.end === 0 ? 1 : -1;
      it.ok = true;
      it.px = smp.x; it.pz = smp.z; it.tx = smp.tx * sign; it.tz = smp.tz * sign; it.deck = smp.deck;
      it.trim = it.end === 0 ? q.trimA : q.trimB;
      it.margin = it.end === 0 ? q.marginA : q.marginB;
      it.xw = it.end === 0 ? q.xwA : q.xwB;
    }
  }
  return { E, J, nodes, edges, classes };
}

// גובה הכביש בנקודה: סיפון (אם גשר) או קרקע
function yAt(env, deck, x, z) { return deck != null ? deck : env.H(x, z) + ROAD_LIFT; }

/**
 * בונה את הגאומטריה של הכבישים לאריחים. מחזיר רשימת רמזורים ומעברי חצייה (לאביזרים).
 * env: { H, geo(x,z,layer) }
 */
export function buildRoads(net, env) {
  const { E, J } = net;
  const signalHeads = [];
  for (const q of E) {
    if (!q.samples || q.samples.length < 2) continue;
    const mid = q.samples[q.samples.length >> 1];
    const gg = env.geo(mid.x, mid.z, 'ground');
    const mg = env.geo(mid.x, mid.z, 'marks');
    const wg = env.geo(mid.x, mid.z, 'walls');
    ribbon(q, gg, env);
    markings(q, mg, env);
    if (q.shoulder || q.race || q.e.bridge) rails(q, wg, env);
  }
  for (const j of J) {
    if (j.type === 'none' || j.type === 'smooth') continue;
    const gg = env.geo(j.n.x, j.n.z, 'ground');
    const mg = env.geo(j.n.x, j.n.z, 'marks');
    if (j.type === 'end') endCap(j, E, gg, env);
    else junction(j, E, gg, mg, env, signalHeads);
  }
  return { signalHeads };
}

// הרצועה: אספלט + שוליים + אבן שפה + מדרכה + דופן חיצונית
function ribbon(q, g, env) {
  const S = q.samples;
  const hw = q.hw, sw = q.sw;
  const par = [q.surf, 0, 3, 0];
  const rows = S.map((p) => {
    const [rx, rz] = rot(p.tx, p.tz);
    const L = [p.x - rx * hw, p.z - rz * hw], Rr = [p.x + rx * hw, p.z + rz * hw];
    return { p, rx, rz, L, R: Rr, yL: yAt(env, p.deck, L[0], L[1]), yR: yAt(env, p.deck, Rr[0], Rr[1]) };
  });
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i], b = rows[i + 1];
    // u = אורך (מ'), v = רוחב (מ' מהשול השמאלי) — לפסי הצמיגים
    upQuadF(g, [a.L[0], a.yL, a.L[1]], [b.L[0], b.yL, b.L[1]], [b.R[0], b.yR, b.R[1]], [a.R[0], a.yR, a.R[1]], q.color, par,
      [a.p.s, 0], [b.p.s, 0], [b.p.s, hw * 2], [a.p.s, hw * 2]);
  }
  // נורמל למעלה: quadAuto לפי הסדר; מוודאים — הסדר L(a)→L(b)→R(b)→R(a) עם R מימין לכיוון: פונה למעלה
  if (sw > 0) {
    const surf = q.alley ? K.STONE : (q.dist === 'oldtown' ? K.STONE : K.PAVERS);
    const sc = surf === K.STONE ? C.stone : C.pavers;
    const paint = q.e.cls === 'street' && (q.dist === 'downtown' || q.dist === 'suburbs' || q.dist === 'marina') ? 1 + (q.e.id % 3 === 0 ? 1 : 0) : 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i], b = rows[i + 1];
        const ia = side > 0 ? a.R : a.L, ib = side > 0 ? b.R : b.L;
        const yia = side > 0 ? a.yR : a.yL, yib = side > 0 ? b.yR : b.yL;
        const oa = [ia[0] + a.rx * sw * side, ia[1] + a.rz * sw * side], ob = [ib[0] + b.rx * sw * side, ib[1] + b.rz * sw * side];
        const ty = CURB_H;
        // אבן שפה (הדופן) — צבועה לפעמים
        const cp = paint && hash1(q.e.id * 7 + i) < 0.5 ? paint : 0;
        sideFace(g, [ia[0], yia, ia[1]], [ib[0], yib, ib[1]], ty, a.p.x, a.p.z, false, [K.CURB, 0, 3, cp], C.curb);
        // המדרכה
        const gy = (x, z, y) => Math.max(y, a.p.deck != null ? y : env.H(x, z) + ROAD_LIFT);
        const yoa = gy(oa[0], oa[1], yia), yob = gy(ob[0], ob[1], yib);
        upQuad(g, [ia[0], yia + ty, ia[1]], [ib[0], yib + ty, ib[1]], [ob[0], yob + ty, ob[1]], [oa[0], yoa + ty, oa[1]], sc, [surf, 0, 3, 0]);
        // הדופן החיצונית — עד הקרקע
        const down = a.p.deck != null ? 1.2 : 0.5;
        sideFace(g, [oa[0], yoa - down, oa[1]], [ob[0], yob - down, ob[1]], ty + down, a.p.x, a.p.z, true);
      }
    }
  } else {
    // בלי מדרכה: שוליים (חצץ/בטון) בכביש מהיר, דופן קטנה בשאר
    const shw = q.shoulder ? 1.6 : 0.6;
    const sc = q.shoulder ? C.concrete : q.surf === K.STONE ? C.stone : q.surf === K.DIRT ? C.dirt : col('#8d8a80');
    for (const side of [-1, 1]) {
      for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i], b = rows[i + 1];
        const ia = side > 0 ? a.R : a.L, ib = side > 0 ? b.R : b.L;
        const yia = side > 0 ? a.yR : a.yL, yib = side > 0 ? b.yR : b.yL;
        const oa = [ia[0] + a.rx * shw * side, ia[1] + a.rz * shw * side], ob = [ib[0] + b.rx * shw * side, ib[1] + b.rz * shw * side];
        const dropA = a.p.deck != null ? 0 : 0.25, dropB = b.p.deck != null ? 0 : 0.25;
        const yoa = a.p.deck != null ? yia : Math.min(yia, env.H(oa[0], oa[1]) + ROAD_LIFT) - dropA;
        const yob = b.p.deck != null ? yib : Math.min(yib, env.H(ob[0], ob[1]) + ROAD_LIFT) - dropB;
        const k = q.shoulder ? K.CONCRETE : q.surf;
        upQuad(g, [ia[0], yia, ia[1]], [ib[0], yib, ib[1]], [ob[0], yob, ob[1]], [oa[0], yoa, oa[1]], sc, [k, 0, 3, 0]);
      }
    }
  }
}

// קו סימון לאורך הרצועה: off — היסט מהמרכז (ימינה +), w — רוחב, dash/gap — 0 = רציף
function line(q, g, env, off, w, dash, gap, colr) {
  const S = q.samples;
  const par = [K.PLAIN, 0, 3, 0];
  const P = (smp, o) => {
    const [rx, rz] = rot(smp.tx, smp.tz);
    const x = smp.x + rx * o, z = smp.z + rz * o;
    return [x, yAt(env, smp.deck, x, z) + 0.015, z];
  };
  const quadSeg = (a, b, sa, sb) => {
    // a,b — דגימות; sa,sb — מרחקים בתוך הקטע (לחתיכת מקף)
    const lerpS = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: a.tx + (b.tx - a.tx) * t, tz: a.tz + (b.tz - a.tz) * t, deck: a.deck == null ? null : a.deck + (b.deck - a.deck) * t });
    const span = b.s - a.s || 1;
    const A = lerpS((sa - a.s) / span), B = lerpS((sb - a.s) / span);
    const l = Math.hypot(A.tx, A.tz) || 1, l2 = Math.hypot(B.tx, B.tz) || 1;
    A.tx /= l; A.tz /= l; B.tx /= l2; B.tz /= l2;
    const a0 = P(A, off - w / 2), a1 = P(A, off + w / 2), b0 = P(B, off - w / 2), b1 = P(B, off + w / 2);
    upQuad(g, a0, b0, b1, a1, colr, par);
  };
  if (!dash) {
    for (let i = 0; i + 1 < S.length; i++) quadSeg(S[i], S[i + 1], S[i].s, S[i + 1].s);
    return;
  }
  const period = dash + gap;
  let i = 0;
  const s0 = S[0].s, s1 = S[S.length - 1].s;
  for (let d = Math.ceil(s0 / period) * period; d + dash <= s1; d += period) {
    while (i < S.length - 2 && S[i + 1].s < d) i++;
    let j = i;
    while (j < S.length - 2 && S[j + 1].s < d + dash) j++;
    if (j === i) quadSeg(S[i], S[i + 1], d, d + dash);
    else {
      quadSeg(S[i], S[i + 1], d, S[i + 1].s);
      for (let k = i + 1; k < j; k++) quadSeg(S[k], S[k + 1], S[k].s, S[k + 1].s);
      quadSeg(S[j], S[j + 1], S[j].s, d + dash);
    }
  }
}

function markings(q, g, env) {
  const S = q.samples;
  if (S.length < 2) return;
  const cls = q.e.cls;
  const F = q.e.lanesF || 1, B = q.e.lanesB || 0;
  const W = q.hw * 2;
  if (q.race) {
    // מסלול מירוצים: קווי שוליים לבנים
    line(q, g, env, -q.hw + 0.4, 0.25, 0, 0, C.white);
    line(q, g, env, q.hw - 0.4, 0.25, 0, 0, C.white);
    return;
  }
  if (cls === 'highway') {
    const inner = 0.7, outer = q.hw - 0.55;
    if (B > 0) {
      line(q, g, env, -inner, 0.15, 0, 0, C.yellow);
      line(q, g, env, inner, 0.15, 0, 0, C.yellow);
    }
    line(q, g, env, -outer, 0.2, 0, 0, C.white);
    line(q, g, env, outer, 0.2, 0, 0, C.white);
    const lw = (outer - inner) / Math.max(1, F);
    for (let k = 1; k < F; k++) line(q, g, env, inner + lw * k, 0.15, 3, 9, C.white);
    const lwb = (outer - inner) / Math.max(1, B);
    for (let k = 1; k < B; k++) line(q, g, env, -(inner + lwb * k), 0.15, 3, 9, C.white);
    return;
  }
  if (cls === 'avenue') {
    if (B > 0) { line(q, g, env, -0.14, 0.12, 0, 0, C.white); line(q, g, env, 0.14, 0.12, 0, 0, C.white); }
    const lw = (q.hw - 0.3) / Math.max(1, F);
    for (let k = 1; k < F; k++) line(q, g, env, 0.2 + lw * k, 0.12, 3, 5, C.white);
    for (let k = 1; k < B; k++) line(q, g, env, -(0.2 + lw * k), 0.12, 3, 5, C.white);
    return;
  }
  if (cls === 'street' && !q.alley) {
    if (B > 0) line(q, g, env, 0, 0.12, 3, 4, C.white);
    else for (let k = 1; k < F; k++) line(q, g, env, -q.hw + (W / F) * k, 0.12, 3, 4, C.white);
  }
}

// מעקות בטיחות (כביש מהיר, גשרים, מסלול): קורה על עמודים
function rails(q, g, env) {
  const S = q.samples;
  const off = q.hw + (q.shoulder ? 1.4 : q.sw > 0 ? q.sw - 0.15 : 0.3);
  const railC = q.race ? col('#D9DCDE') : col('#B9BEC2');
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      const [ra, rb] = rot(a.tx, a.tz), [sa, sb] = rot(b.tx, b.tz);
      const ax = a.x + ra * off * side, az = a.z + rb * off * side;
      const bx = b.x + sa * off * side, bz = b.z + sb * off * side;
      const ya = yAt(env, a.deck, ax, az) + (q.sw > 0 && a.deck != null ? CURB_H : 0), yb = yAt(env, b.deck, bx, bz) + (q.sw > 0 && b.deck != null ? CURB_H : 0);
      const bridge = a.deck != null;
      const h = bridge ? 1.1 : 0.75;
      g.beam(ax, ya + h, az, bx, yb + h, bz, bridge ? 0.12 : 0.3, railC, [K.PLAIN, 0, 3, 0]);
      if (bridge) g.beam(ax, ya + 0.55, az, bx, yb + 0.55, bz, 0.06, railC, [K.PLAIN, 0, 3, 0]);
      g.beam(ax, ya - 0.1, az, ax, ya + h, az, 0.12, col('#8E9499'), [K.PLAIN, 0, 3, 0]);
    }
  }
}

function endCap(j, E, g, env) {
  const it = j.list[0];
  if (!it || !it.ok) return;
  const q = E[it.ei];
  const r = q.hw;
  const cx = it.px, cz = it.pz;
  const base = Math.atan2(it.tz, it.tx); // הכיוון החוצה (לתוך הכביש)
  const seg = 10;
  const yc = yAt(env, it.deck, cx, cz);
  for (let i = 0; i < seg; i++) {
    const a0 = base + Math.PI / 2 + (i / seg) * Math.PI, a1 = base + Math.PI / 2 + ((i + 1) / seg) * Math.PI;
    const p0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
    const y0 = yAt(env, it.deck, p0[0], p0[1]), y1 = yAt(env, it.deck, p1[0], p1[1]);
    up(g, [cx, yc, cz], [p0[0], y0, p0[1]], [p1[0], y1, p1[1]], q.color, [q.surf, 0, 3, 0]);
    if (q.sw > 0) {
      const o0 = [cx + Math.cos(a0) * (r + q.sw), cz + Math.sin(a0) * (r + q.sw)], o1 = [cx + Math.cos(a1) * (r + q.sw), cz + Math.sin(a1) * (r + q.sw)];
      const sc = q.dist === 'oldtown' ? C.stone : C.pavers, sk = q.dist === 'oldtown' ? K.STONE : K.PAVERS;
      upQuad(g, [p0[0], y0 + CURB_H, p0[1]], [p1[0], y1 + CURB_H, p1[1]], [o1[0], y1 + CURB_H, o1[1]], [o0[0], y0 + CURB_H, o0[1]], sc, [sk, 0, 3, 0]);
      sideFace(g, [p0[0], y0, p0[1]], [p1[0], y1, p1[1]], CURB_H, cx, cz, false);
      sideFace(g, [o0[0], y0 - 0.5, o0[1]], [o1[0], y1 - 0.5, o1[1]], CURB_H + 0.5, cx, cz, true);
    }
  }
}

// משולש שפונה למעלה (מסדר לפי הצורך)
function up(g, a, b, c, colr, par) {
  const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
  const ny = uz * wx - ux * wz;
  if (ny >= 0) g.triAuto(a, b, c, colr, par); else g.triAuto(a, c, b, colr, par);
}
function upQuad(g, a, b, c, d, colr, par) { up(g, a, b, c, colr, par); up(g, a, c, d, colr, par); }
function upQuadF(g, a, b, c, d, colr, par, fa, fb, fc, fd) {
  const ux = b[0] - a[0], uz = b[2] - a[2], wx = c[0] - a[0], wz = c[2] - a[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(a, b, c, d, colr, par, fa, fb, fc, fd);
  else g.quadAuto(a, d, c, b, colr, par, fa, fd, fc, fb);
}
// דופן אנכית בין שתי נקודות, פונה החוצה ממרכז (outward=true) או אליו
function sideFace(g, a, b, h, cx, cz, outward, par = [K.CURB, 0, 3, 0], colr = C.curb) {
  const mx = (a[0] + b[0]) / 2 - cx, mz = (a[2] + b[2]) / 2 - cz;
  const nx = b[2] - a[2], nz = -(b[0] - a[0]); // נורמל של הסדר b,a,a',b'
  const facesOut = nx * mx + nz * mz > 0;
  const A = [a[0], a[1], a[2]], B = [b[0], b[1], b[2]], A2 = [a[0], a[1] + h, a[2]], B2 = [b[0], b[1] + h, b[2]];
  if (facesOut === outward) g.quadAuto(B, A, A2, B2, colr, par); else g.quadAuto(A, B, B2, A2, colr, par);
}

function junction(j, E, g, mg, env, signalHeads) {
  const L = j.list.filter((it) => it.ok);
  if (L.length < 2 && j.type !== 'round') return;
  const cx = j.n.x, cz = j.n.z;
  const yc = env.H(cx, cz) + ROAD_LIFT;
  const Y = (x, z) => env.H(x, z) + ROAD_LIFT;
  const poly = [];
  const corners = [];
  for (let k = 0; k < L.length; k++) {
    const a = L[k], b = L[(k + 1) % L.length];
    const qa = E[a.ei], qb = E[b.ei];
    const [ra0, ra1] = rot(a.tx, a.tz), [rb0, rb1] = rot(b.tx, b.tz);
    const Pm = [a.px - ra0 * qa.hw, a.pz - ra1 * qa.hw], Pp = [a.px + ra0 * qa.hw, a.pz + ra1 * qa.hw];
    poly.push(Pm, Pp);
    const Qm = [b.px - rb0 * qb.hw, b.pz - rb1 * qb.hw];
    // הפינה בין a (צד +) ל-b (צד −)
    let inner, outer;
    const swA = qa.sw, swB = qb.sw;
    const Po = [Pp[0] + ra0 * swA, Pp[1] + ra1 * swA], Qo = [Qm[0] - rb0 * swB, Qm[1] - rb1 * swB];
    if (j.type === 'round') {
      inner = arcBetween(cx, cz, Pp, Qm, j.R);
      outer = arcBetween(cx, cz, Po, Qo, j.R + Math.max(swA, swB, 0.01));
      if (L.length === 1) { inner = []; outer = []; }
    } else {
      const cross = a.tx * b.tz - a.tz * b.tx;
      const hit = intersect(Pp[0], Pp[1], -a.tx, -a.tz, Qm[0], Qm[1], -b.tx, -b.tz);
      if (hit && cross > 0.08 && hit[0] > 0 && hit[1] > 0 && hit[0] < 60 && hit[1] < 60) {
        const Cr = [Pp[0] - a.tx * hit[0], Pp[1] - a.tz * hit[0]];
        inner = bez(Pp, Cr, Qm, 8);
        const ho = intersect(Po[0], Po[1], -a.tx, -a.tz, Qo[0], Qo[1], -b.tx, -b.tz);
        if (ho && ho[0] > -2 && ho[1] > -2 && ho[0] < 70 && ho[1] < 70) outer = bez(Po, [Po[0] - a.tx * ho[0], Po[1] - a.tz * ho[0]], Qo, 8);
        else outer = bez(Po, [(Po[0] + Qo[0]) / 2, (Po[1] + Qo[1]) / 2], Qo, 8);
      } else {
        inner = [Pp, Qm];
        outer = [Po, Qo];
      }
    }
    for (let i = 1; i < inner.length - 1; i++) poly.push(inner[i]);
    corners.push({ inner, outer, swA, swB, qa, qb });
  }
  // מילוי הצומת (מניפה מהמרכז) — אספלט
  const q0 = E[L[0].ei];
  const surf = L.every((it) => E[it.ei].surf === K.STONE) ? K.STONE : K.ASPHALT;
  const jc = surf === K.STONE ? C.stone : q0.e.cls === 'highway' ? C.asphaltHw : C.asphalt;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    up(g, [cx, yc, cz], [a[0], Y(a[0], a[1]), a[1]], [b[0], Y(b[0], b[1]), b[1]], jc, [surf, 0, 3, 0]);
  }
  if (j.type === 'round') {
    const seg = 32;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * (j.R + 0.6), cz + Math.sin(a0) * (j.R + 0.6)], p1 = [cx + Math.cos(a1) * (j.R + 0.6), cz + Math.sin(a1) * (j.R + 0.6)];
      up(g, [cx, yc, cz], [p0[0], Y(p0[0], p0[1]), p0[1]], [p1[0], Y(p1[0], p1[1]), p1[1]], C.asphalt, [K.ASPHALT, 0, 3, 0]);
      // האי: אבן שפה + דשא מוגבה
      const r = j.island;
      const i0 = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], i1 = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
      const yi0 = Y(i0[0], i0[1]), yi1 = Y(i1[0], i1[1]);
      sideFace(g, [i0[0], yi0, i0[1]], [i1[0], yi1, i1[1]], 0.25, cx, cz, true, [K.CURB, 0, 3, 1], C.curb);
      const r2 = r - 0.5;
      const k0 = [cx + Math.cos(a0) * r2, cz + Math.sin(a0) * r2], k1 = [cx + Math.cos(a1) * r2, cz + Math.sin(a1) * r2];
      upQuad(g, [i0[0], yi0 + 0.25, i0[1]], [i1[0], yi1 + 0.25, i1[1]], [k1[0], yi1 + 0.25, k1[1]], [k0[0], yi0 + 0.25, k0[1]], C.curb, [K.CURB, 0, 3, 0]);
      up(g, [cx, yc + 0.32, cz], [k0[0], yi0 + 0.3, k0[1]], [k1[0], yi1 + 0.3, k1[1]], C.grass, [K.GRASS, 0, 3, 0]);
      // קו שוליים לבן סביב האי ובשפה החיצונית
      const w0 = [cx + Math.cos(a0) * (r + 0.6), cz + Math.sin(a0) * (r + 0.6)], w1 = [cx + Math.cos(a1) * (r + 0.6), cz + Math.sin(a1) * (r + 0.6)];
      const v0 = [cx + Math.cos(a0) * (r + 0.8), cz + Math.sin(a0) * (r + 0.8)], v1 = [cx + Math.cos(a1) * (r + 0.8), cz + Math.sin(a1) * (r + 0.8)];
      upQuad(mg, [w0[0], Y(w0[0], w0[1]) + 0.015, w0[1]], [w1[0], Y(w1[0], w1[1]) + 0.015, w1[1]], [v1[0], Y(v1[0], v1[1]) + 0.015, v1[1]], [v0[0], Y(v0[0], v0[1]) + 0.015, v0[1]], C.white, [K.PLAIN, 0, 3, 0]);
      if (i % 2 === 0 && j.R - r > 8.5) {
        const m = r + (j.R - r) / 2;
        const d0 = [cx + Math.cos(a0) * (m - 0.07), cz + Math.sin(a0) * (m - 0.07)], d1 = [cx + Math.cos(a1) * (m - 0.07), cz + Math.sin(a1) * (m - 0.07)];
        const e0 = [cx + Math.cos(a0) * (m + 0.07), cz + Math.sin(a0) * (m + 0.07)], e1 = [cx + Math.cos(a1) * (m + 0.07), cz + Math.sin(a1) * (m + 0.07)];
        upQuad(mg, [d0[0], Y(d0[0], d0[1]) + 0.015, d0[1]], [d1[0], Y(d1[0], d1[1]) + 0.015, d1[1]], [e1[0], Y(e1[0], e1[1]) + 0.015, e1[1]], [e0[0], Y(e0[0], e0[1]) + 0.015, e0[1]], C.white, [K.PLAIN, 0, 3, 0]);
      }
    }
  }
  // מדרכות בפינות
  for (const c of corners) {
    if (c.swA <= 0 && c.swB <= 0) continue;
    const n = Math.min(c.inner.length, c.outer.length);
    if (n < 2) continue;
    const inner = resample(c.inner, n), outer = resample(c.outer, n);
    const sk = c.qa.dist === 'oldtown' ? K.STONE : K.PAVERS, sc = sk === K.STONE ? C.stone : C.pavers;
    for (let i = 0; i + 1 < n; i++) {
      const a = inner[i], b = inner[i + 1], oa = outer[i], ob = outer[i + 1];
      const ya = Y(a[0], a[1]), yb = Y(b[0], b[1]);
      const yoa = Math.max(ya, Y(oa[0], oa[1])), yob = Math.max(yb, Y(ob[0], ob[1]));
      upQuad(g, [a[0], ya + CURB_H, a[1]], [b[0], yb + CURB_H, b[1]], [ob[0], yob + CURB_H, ob[1]], [oa[0], yoa + CURB_H, oa[1]], sc, [sk, 0, 3, 0]);
      sideFace(g, [a[0], ya, a[1]], [b[0], yb, b[1]], CURB_H, cx, cz, false);
      sideFace(g, [oa[0], yoa - 0.5, oa[1]], [ob[0], yob - 0.5, ob[1]], CURB_H + 0.5, cx, cz, true);
    }
  }
  // מעברי חצייה, קווי עצירה ורמזורים
  for (const it of L) {
    const q = E[it.ei];
    const [rx, rz] = rot(it.tx, it.tz);
    const hw = q.hw;
    if (it.xw) {
      // הפסים: מקבילים לכיוון הנסיעה, ב-[trim − margin + 0.6, trim − 0.8] מהקצה (לכיוון הצומת)
      const d0 = it.margin - 0.7, d1 = 0.6; // מרחק אחורה מנקודת הקצה
      const stripes = Math.floor((hw * 2 - 0.8) / 1.0);
      for (let s = 0; s < stripes; s++) {
        const o = -hw + 0.6 + s * 1.0;
        const p = (back, off) => {
          const x = it.px - it.tx * back + rx * off, z = it.pz - it.tz * back + rz * off;
          return [x, Y(x, z) + 0.016, z];
        };
        upQuad(mg, p(d0, o), p(d1, o), p(d1, o + 0.5), p(d0, o + 0.5), C.white, [K.PLAIN, 0, 3, 0]);
      }
    }
    if (j.n.signal) {
      // קו עצירה על הנתיבים הנכנסים (צד −r של הכיוון החוצה)
      const p = (fwd, off) => {
        const x = it.px + it.tx * fwd + rx * off, z = it.pz + it.tz * fwd + rz * off;
        return [x, Y(x, z) + 0.016, z];
      };
      upQuad(mg, p(0.2, -hw + 0.3), p(0.6, -hw + 0.3), p(0.6, -0.2), p(0.2, -0.2), C.white, [K.PLAIN, 0, 3, 0]);
      // הרמזור: על המדרכה בצד הנכנס, זרוע מעל הכביש
      const back = it.xw ? 0.2 : 0;
      const off = hw + Math.min(0.8, Math.max(0.5, q.sw * 0.4));
      const px = it.px - it.tx * back - rx * off, pz = it.pz - it.tz * back - rz * off;
      signalHeads.push({ node: j.ni, x: px, z: pz, y: Y(px, pz) + (q.sw > 0 ? CURB_H : 0), tx: it.tx, tz: it.tz, rx: -rx, rz: -rz, arm: Math.min(hw - 0.8, q.e.cls === 'highway' ? 8 : 5.5), dirx: it.tx, dirz: it.tz });
    }
  }
}

function arcBetween(cx, cz, P, Q, r) {
  let a0 = Math.atan2(P[1] - cz, P[0] - cx), a1 = Math.atan2(Q[1] - cz, Q[0] - cx);
  while (a1 < a0) a1 += Math.PI * 2;
  const n = Math.max(2, Math.ceil((a1 - a0) / 0.15));
  const out = [P];
  for (let i = 1; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  out.push(Q);
  return out;
}
function resample(pts, n) {
  if (pts.length === n) return pts;
  const { L, s } = polyLen(pts);
  const out = [];
  for (let i = 0; i < n; i++) { const p = at(pts, s, (L * i) / (n - 1)); out.push([p[0], p[1]]); }
  return out;
}

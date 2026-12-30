// נסיעה של רכב באירוע (r8-life): מסלול על הנתיב הימני, מהרחוב הקודם אל מקום החניה ובחזרה לתנועה. הרכב זז לפי המסלול
// (vehicles.ride — הגוף צמוד לכביש והגלגלים מסתובבים), מאט לפני מי שלפניו, ואף פעם לא עומד על הנתיב: עוצרים רק במקום חניה.
const hyp = Math.hypot;

export function createRoads(ctx) {
  let E = null, at = null;
  function init() {
    const pn = ctx.api('city').pedNet && ctx.api('city').pedNet(); if (!pn) return false;
    // העיר משחררת את הדגימות של הכביש אחרי הטעינה — שומרים כאן רק מה שצריך לנסיעה (מיקום וכיוון)
    at = new Map();
    E = pn.E.map((q, i) => {
      const o = { e: { id: q.e.id, a: q.e.a, b: q.e.b, lanesF: q.e.lanesF, lanesB: q.e.lanesB }, hw: q.hw, bays: !!(q.bays && q.bays.length), D: null };
      if (!q.draw || q.draw.length < 2 || q.struct || q.race || q.e.cls === 'highway') return o;
      o.D = new Float32Array(q.draw.length * 4); q.draw.forEach((p, k) => { o.D[k * 4] = p.x; o.D[k * 4 + 1] = p.z; o.D[k * 4 + 2] = p.tx; o.D[k * 4 + 3] = p.tz; });
      for (const n of [q.e.a, q.e.b]) { const l = at.get(n); if (l) l.push(i); else at.set(n, [i]); }
      return o;
    });
    return true;
  }
  const laneOff = (q) => (q.bays ? 1.75 : Math.max(1.5, q.hw - 1.9));
  /** הנתיב הימני של הקשת בכיוון dir (1 — a→b): [[x, z]…] */
  function lane(i, dir) {
    const q = E[i], o = laneOff(q), out = [], D = q.D, n = D.length / 4;
    for (let k = 0; k < n; k++) { const p = (dir > 0 ? k : n - 1 - k) * 4; out.push([D[p] - D[p + 3] * o * dir, D[p + 1] + D[p + 2] * o * dir]); }
    return out;
  }
  const open = (q, dir) => (dir > 0 ? (q.e.lanesF ?? 1) > 0 : (q.e.lanesB ?? 1) > 0);
  /** ממשיכים מקצה הקשת אל הקשת הכי ישרה; back — לאחור (מי שמגיע אלינו) */
  function extend(i, dir, len, back) {
    const out = []; let cur = i, d = dir, L = 0; const seen = new Set([i]);
    while (L < len) {
      const q = E[cur], node = (d > 0) !== !!back ? q.e.b : q.e.a, mine = lane(cur, d), m = mine.length;
      const hx = back ? mine[1][0] - mine[0][0] : mine[m - 1][0] - mine[m - 2][0], hz = back ? mine[1][1] - mine[0][1] : mine[m - 1][1] - mine[m - 2][1], hl = hyp(hx, hz) || 1;
      let best = null, bs = 0.05;
      for (const j of at.get(node) || []) {
        if (seen.has(j)) continue;
        const r = E[j], nd = (r.e.a === node) !== !!back ? 1 : -1; if (!open(r, nd) || r.e.a === r.e.b) continue;
        const l = lane(j, nd), k = l.length, ax = back ? l[k - 1][0] - l[k - 2][0] : l[1][0] - l[0][0], az = back ? l[k - 1][1] - l[k - 2][1] : l[1][1] - l[0][1];
        const c = (ax * hx + az * hz) / (hl * (hyp(ax, az) || 1)); if (c > bs) { bs = c; best = { j, nd, l }; }
      }
      if (!best) break;
      seen.add(best.j); cur = best.j; d = best.nd;
      for (let k = 1; k < best.l.length; k++) L += hyp(best.l[k][0] - best.l[k - 1][0], best.l[k][1] - best.l[k - 1][1]);
      if (back) out.unshift(...best.l); else out.push(...best.l);
    }
    return out;
  }
  const lenOf = (P) => { let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; };
  /** דגימה כל מטר, אחרי החלקה של הפינות */
  function smooth(P) {
    for (let r = 0; r < 3; r++) { const o = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(P[P.length - 1]); P = o; }
    const out = [P[0]]; let need = 1;
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]); let s = need; while (s <= L) { const t = s / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); s += 1; } need = s - L; }
    return out;
  }
  const near = (P, x, z) => { let k = 0, bd = 1e9; for (let i = 0; i < P.length; i++) { const d = hyp(P[i][0] - x, P[i][1] - z); if (d < bd) { bd = d; k = i; } } return k; };
  function dense(P) { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.round(hyp(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } o.push(P[P.length - 1]); return o; }
  /** אל מקום החניה (bay: {x, z, h}): מתחילים back מ' לפניו. dir — כיוון הנסיעה על הקשת */
  function toBay(ei, dir, bay, back = 170) {
    let P = dense(lane(ei, dir)); const k = near(P, bay.x, bay.z); P = P.slice(0, k + 1);
    if (lenOf(P) < back) P = dense([...extend(ei, dir, back - lenOf(P), true), ...P]);
    while (P.length > 2 && lenOf(P) > back) P.shift();
    const fx = Math.sin(bay.h), fz = -Math.cos(bay.h);
    P = P.filter((p) => (p[0] - bay.x) * fx + (p[1] - bay.z) * fz < -13 || hyp(p[0] - bay.x, p[1] - bay.z) > 24);
    P.push([bay.x - fx * 5, bay.z - fz * 5], [bay.x - fx * 2.4, bay.z - fz * 2.4], [bay.x, bay.z]);
    return smooth(P);
  }
  /** ממקום החניה בחזרה לכביש, ועוד fwd מ' */
  function fromBay(ei, dir, bay, fwd = 190) {
    let P = dense(lane(ei, dir)); P = P.slice(near(P, bay.x, bay.z));
    if (lenOf(P) < fwd) P = dense([...P, ...extend(ei, dir, fwd - lenOf(P), false)]);
    while (P.length > 2 && lenOf(P) > fwd) P.pop();
    const fx = Math.sin(bay.h), fz = -Math.cos(bay.h);
    P = P.filter((p) => (p[0] - bay.x) * fx + (p[1] - bay.z) * fz > 12 || hyp(p[0] - bay.x, p[1] - bay.z) > 24);
    P.unshift([bay.x, bay.z], [bay.x + fx * 2, bay.z + fz * 2], [bay.x + fx * 4, bay.z + fz * 4]);
    return smooth(P);
  }

  /** נוהג: step(dt) → true כשהגיע. o: v (מ"ש), stop (עוצר בסוף), v0 */
  function drive(vid, P, o = {}) {
    const V = ctx.api('vehicles'), n = P.length, half = 1.35; let s = 0, v = o.v0 || 0, stuck = 0;
    const vmax = o.v || 11, list = [];
    const pt = (q) => { const i = Math.max(0, Math.min(n - 2, Math.floor(q))), t = Math.max(0, Math.min(1, q - i)); return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; };
    // המהירות המותרת בכל נקודה לפי העיקול
    const cap = new Float32Array(n); for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 4)], b = P[i], c = P[Math.min(n - 1, i + 4)], u = Math.atan2(b[1] - a[1], b[0] - a[0]), w = Math.atan2(c[1] - b[1], c[0] - b[0]); let d = Math.abs(w - u); if (d > Math.PI) d = 2 * Math.PI - d; cap[i] = i < 4 || i > n - 5 ? vmax : Math.min(vmax, Math.sqrt(2.6 / Math.max(0.004, d / 4))); }
    for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], Math.sqrt(cap[i + 1] ** 2 + 2 * 2.4));
    return {
      step(dt) {
        if (!V.get(vid)) return true;
        let want = cap[Math.min(n - 1, Math.floor(s + 1))]; const rem = n - 1 - s;
        if (o.stop !== false) want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (rem - 0.05))) + 0.12);
        // מי שלפנינו: מאטים; אחרי 5 שניות של עמידה מאחורי מישהו — ממשיכים לאט (לא נתקעים לנצח)
        const L = V.listInto ? V.listInto(list) || list : V.list(); let gap = 99; const p = pt(s), q = pt(s + 4), dx = q[0] - p[0], dz = q[1] - p[1], dl = hyp(dx, dz) || 1, fx = dx / dl, fz = dz / dl;
        for (let i = 0; i < L.length; i++) { const c = L[i]; if (c.id === vid) continue; const ex = c.x - p[0], ez = c.z - p[1], al = ex * fx + ez * fz; if (al < 1 || al > 26 || Math.abs(-ex * fz + ez * fx) > 1.7) continue; gap = Math.min(gap, al - (o.len || 6) / 2 - 2.6); }
        const P0 = ctx.api('player').position(); if (P0 && ctx.api('player').mode() === 'foot') { const ex = P0.x - p[0], ez = P0.z - p[1], al = ex * fx + ez * fz; if (al > 0 && al < 22 && Math.abs(-ex * fz + ez * fx) < 1.6) gap = Math.min(gap, al - (o.len || 6) / 2 - 1.5); }
        if (gap < 90) { stuck = gap < 1.5 ? stuck + dt : Math.max(0, stuck - dt); if (stuck < 5) want = Math.min(want, Math.max(0, gap * 0.8)); else if (gap > -1.5) want = Math.min(want, 2.5); }
        v += Math.max(-4.5 * dt, Math.min(2.6 * dt, want - v)); if (v < 0.02 && rem < 0.3) v = 0;
        s = Math.min(n - 1, s + v * dt);
        const c = pt(s), a = pt(s - half), b = pt(s + half), h = s < half ? Math.atan2(pt(half * 2)[0] - P[0][0], -(pt(half * 2)[1] - P[0][1])) : s > n - 1 - half ? Math.atan2(P[n - 1][0] - pt(n - 1 - half * 2)[0], -(P[n - 1][1] - pt(n - 1 - half * 2)[1])) : Math.atan2(b[0] - a[0], -(b[1] - a[1]));
        V.ride(vid, { x: c[0], z: c[1], heading: h, speed: v }, dt);
        return o.stop === false ? rem < 1.5 : rem < 0.25;
      },
      left: () => n - 1 - s, speed: () => v,
    };
  }
  return { init, toBay, fromBay, drive, lane, edge: (i) => (E && E[i] && E[i].D ? E[i] : null) };
}

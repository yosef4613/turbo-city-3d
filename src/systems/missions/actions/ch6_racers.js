// הקו והנהגים של המירוץ הגדול (m30): קו חלק עם מהירות מותרת בכל נקודה, ונהג עם אופי. קוד טהור (בלי three), עובד גם ב-node.
// createLine(path, halfAt) → { pts:[{x,z,h}], lens, total, at(s, r) → {x,z,h}, near(x,z,hint) → {s,l,i}, curve(s), half(s), corners(), bridges(E) }
// createRacer(line, cfg) → אותה צורה כמו missions/driver.js (control / state / progress), בתוספת lat, speed, sync, lost, setEnd ו-cfg
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const STEP = 3;

export function createLine(path, halfAt) {
  // דגימה אחידה, החלקת פינות (חותכים פנימה, אבל נשארים על האספלט), ודגימה שוב
  const sample = (P) => {
    const out = [[P[0][0], P[0][1]]];
    let left = STEP;
    for (let i = 1; i < P.length; i++) {
      let [ax, az] = P[i - 1];
      const [bx, bz] = P[i];
      let L = Math.hypot(bx - ax, bz - az);
      while (L >= left && L > 0) { ax += ((bx - ax) / L) * left; az += ((bz - az) / L) * left; L -= left; left = STEP; out.push([ax, az]); }
      left -= L;
    }
    return out;
  };
  const p0 = sample(path);
  let p = p0.map((q) => q.slice());
  const lim = p0.map((q, i) => (i % 3 ? 0 : clamp((halfAt(q[0], q[1]) - 1.4) * 1.1, 2.5, 7)));
  for (let i = 0; i < lim.length; i++) if (i % 3) lim[i] = lim[i - (i % 3)];
  for (let n = 0; n < 34; n++) {
    const q = p.map((v) => v.slice());
    for (let i = 1; i < p.length - 1; i++) {
      let x = p[i][0] * 0.5 + (p[i - 1][0] + p[i + 1][0]) * 0.25, z = p[i][1] * 0.5 + (p[i - 1][1] + p[i + 1][1]) * 0.25;
      const dx = x - p0[i][0], dz = z - p0[i][1], d = Math.hypot(dx, dz);
      if (d > lim[i]) { x = p0[i][0] + (dx / d) * lim[i]; z = p0[i][1] + (dz / d) * lim[i]; }
      q[i][0] = x; q[i][1] = z;
    }
    p = q;
  }
  p = sample(p);
  const n = p.length, pts = p.map(([x, z]) => ({ x, z, h: 0 })), lens = new Float64Array(n), K = new Float64Array(n), half = new Float64Array(n), vmax = new Float64Array(n);
  for (let i = 1; i < n; i++) lens[i] = lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; pts[i].h = Math.atan2(b.x - a.x, -(b.z - a.z)); half[i] = i % 4 && i > 3 ? half[i - (i % 4)] : halfAt(pts[i].x, pts[i].z); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); K[i] = wrap(pts[b].h - pts[a].h) / Math.max(1, lens[b] - lens[a]); }
  // מהירות מותרת: אחיזה של 6.2 מ'/ש² בפנייה, ובלימה של 5.5 לפניה
  for (let i = 0; i < n; i++) vmax[i] = Math.min(60, Math.sqrt(6.2 / Math.max(1e-4, Math.abs(K[i]))));
  for (let i = n - 2; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[i + 1] ** 2 + 2 * 5.5 * (lens[i + 1] - lens[i])));
  const total = lens[n - 1];
  const idx = (s) => clamp(Math.floor((s / total) * (n - 1)), 0, n - 2);
  const L = {
    pts, lens, total, vmax,
    at(s, r = 0) {
      s = clamp(s, 0, total);
      let i = idx(s);
      while (i < n - 2 && lens[i + 1] < s) i++;
      while (i > 0 && lens[i] > s) i--;
      const a = pts[i], b = pts[i + 1], t = (s - lens[i]) / Math.max(1e-6, lens[i + 1] - lens[i]), h = a.h + wrap(b.h - a.h) * t;
      return { x: a.x + (b.x - a.x) * t + Math.cos(h) * r, z: a.z + (b.z - a.z) * t + Math.sin(h) * r, h, i };
    },
    // הנקודה הקרובה על הקו: s לאורך, l הצידה (ימינה חיובי)
    near(x, z, hint = 0, back = 6, fwd = 26) {
      let bi = hint, bd = Infinity;
      for (let i = Math.max(0, hint - back); i <= Math.min(n - 1, hint + fwd); i++) { const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const q = pts[bi], dx = x - q.x, dz = z - q.z;
      return { i: bi, s: clamp(lens[bi] + dx * Math.sin(q.h) - dz * Math.cos(q.h), 0, total), l: dx * Math.cos(q.h) + dz * Math.sin(q.h), d: Math.sqrt(bd) };
    },
    curve: (s) => Math.abs(K[L.at(s).i]),
    half: (s) => half[L.at(s).i],
    speed: (s) => vmax[L.at(s).i],
    corners() {
      if (L._c) return L._c;
      const out = [];
      for (let i = 0; i < n; i++) {
        if (Math.abs(K[i]) < 0.035) continue;
        let j = i, sum = 0, top = i;
        while (j < n && Math.abs(K[j]) > 0.02 && K[j] * K[i] > 0) { sum += Math.abs(K[j]) * STEP; if (Math.abs(K[j]) > Math.abs(K[top])) top = j; j++; }
        if (sum > 0.6) out.push({ s: lens[i], mid: lens[top], dir: Math.sign(K[i]), turn: sum });
        i = j;
      }
      return (L._c = out);
    },
    // קטעי הגשרים: [התחלה, סוף, מרווח בין שערי נורות]
    bridges(E) {
      if (L._b) return L._b;
      const net = E.env().net, out = [];
      let a = -1;
      for (let i = 0; i < n; i += 3) { const q = net.nearest(pts[i].x, pts[i].z, { maxDist: 14 }), on = !!(q && q.bridge); if (on && a < 0) a = lens[i]; if (!on && a >= 0) { out.push([a, lens[i], lens[i] - a > 250 ? 26 : 16]); a = -1; } }
      return (L._b = out);
    },
  };
  return L;
}

export function createRacer(line, o = {}) {
  const cfg = { top: 33, grip: 1, off: o.off || 0, early: 0, block: null, avoid: null };
  const st = { s: 0, i: 0, done: false, l: 0, off: cfg.off, d: 0, v: 0, far: 0, stuck: 0 };
  let end = line.total;
  const D = {
    cfg, state: st, total: line.total, pts: line.pts, lens: line.lens,
    progress: () => st.s, lat: () => st.l, speed: () => st.v,
    lost: () => st.far > 1.2 || st.stuck > 1.3,
    setEnd(s) { end = Math.min(line.total - 2, s); },
    setSpeed() {}, poseAt: (s) => { const p = line.at(s); return { x: p.x, z: p.z, heading: p.h }; },
    sync(v) { if (!v) return; const q = line.near(v.x, v.z, st.i, 80, 300); st.i = q.i; st.s = q.s; st.l = q.l; st.off = clamp(q.l, -3, 3); st.far = st.stuck = 0; },
    control(v, dt) {
      const q = line.near(v.x, v.z, st.i);
      st.i = q.i; st.s = Math.max(st.s, q.s); st.l = q.l; st.d = q.d; st.v = Math.abs(v.speed);
      if (st.s >= end) st.done = true;
      const half = line.half(st.s) - 1.4, k = line.curve(st.s + st.v * 0.5);
      // הקו הצדדי: הקו שלי → חסימה → עקיפה
      let want = k > 0.02 ? cfg.off * 0.4 : cfg.off, v1 = Math.min(cfg.top, line.speed(st.s + 2 + st.v * 0.22) * cfg.grip);
      if (cfg.block != null && k < 0.02) want = cfg.block;
      if (cfg.avoid) {
        const a = cfg.avoid, side = st.l >= a.l ? 1 : -1;
        want = a.l + side * 2.9;
        if (Math.abs(want) > half) want = a.l - side * 2.9;
        if (a.ds < 6 && Math.abs(st.l - a.l) < 1.9) v1 = Math.min(v1, Math.max(5, Math.abs(a.v) - 1));
      }
      want = clamp(want, -half, half);
      st.off += clamp(want - st.off, -2.6 * dt, 2.6 * dt);
      // בולם מוקדם (הפנייה ליד הכיכר, 30.08): מאט כבר 45 מ' לפניה
      if (cfg.early) { const c = line.corners()[0]; if (c && st.s > c.s - 45 && st.s < c.mid + 4) v1 = Math.min(v1, 8.5); }
      const tp = line.at(Math.min(line.total, st.s + 5.5 + st.v * 0.42), st.off);
      const err = wrap(Math.atan2(tp.x - v.x, -(tp.z - v.z)) - v.heading);
      if (Math.abs(err) > 0.7) v1 = Math.min(v1, 9);
      const c = { steer: clamp(err * 2.3, -1, 1), throttle: 0, brake: 0, handbrake: 0, boost: 0 };
      const sp = v.speed;
      if (sp < v1 - 0.4) c.throttle = clamp((v1 - sp) / 5 + 0.3, 0, 1);
      else if (sp > v1 + 0.6) c.brake = clamp((sp - v1) / 3, 0.2, 1);
      if (Math.abs(sp) < 0.7 && c.throttle > 0) st.stuck += dt; else st.stuck = Math.max(0, st.stuck - dt * 2);
      if (st.d > line.half(st.s) + 6) st.far += dt; else st.far = 0;
      return { controls: c, teleport: null };
    },
  };
  return D;
}

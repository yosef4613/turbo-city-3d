// הנהג האוטומטי של בדיקת הרישיונות: נוהג באמת (המקשים up/down/left/right) לאורך מסלול — קדימה ואחורה — ולא מזיז את הרכב.
(function () {
  const T = () => window.__TC3D, A = (n) => T().api(n), LX = 2506, LZ = 2784;
  const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const lic = () => A('missions').license, dbg = () => lic().center.snapshot().exam;
  const me = () => { const v = A('vehicles').get(A('player').vehicle()); return v && { u: v.x - LX, v: v.z - LZ, h: v.heading, sp: v.speed, type: v.type }; };
  const KEYS = ['up', 'down', 'left', 'right', 'handbrake'], st = {};
  const key = (k, on) => { if (!!st[k] !== !!on) { st[k] = !!on; T().input[on ? 'hold' : 'release'](k); } };
  const free = () => KEYS.forEach((k) => { st[k] = true; key(k, false); });
  // עקומה חלקה דרך הנקודות, כל חצי מטר
  function smooth(P) {
    const out = [];
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.5));
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); }
    }
    out.push(P[P.length - 1]); return out;
  }
  // path [[u, v], …] · o: { sp מ"ש, rev, stop (לעצור בסוף), la, until() }
  function drive(path, o = {}) {
    let m = me(); if (!m) return { ok: false, why: 'no car' };
    const L = (A('vehicles').spec(m.type) || {}).len || 4.6, Q = smooth([[m.u, m.v], ...path]), la = o.la || (o.rev ? 3 + L * 0.35 : 2.6 + L * 0.35), top = o.sp || 5, dir = o.rev ? -1 : 1;
    let i = 0, acc = 0, still = 0, worst = 0;
    const end = Q[Q.length - 1];
    for (let n = 0; n < 6000; n++) {
      m = me(); if (!m || !dbg()) { free(); return { ok: false, why: 'gone' }; }
      if (o.until && o.until()) { free(); return { ok: true, why: 'until' }; }
      while (i + 1 < Q.length && Math.hypot(Q[i + 1][0] - m.u, Q[i + 1][1] - m.v) <= Math.hypot(Q[i][0] - m.u, Q[i][1] - m.v)) i++;
      worst = Math.max(worst, Math.hypot(Q[i][0] - m.u, Q[i][1] - m.v));
      let j = i, s = 0; while (j + 1 < Q.length && s < la) { s += Math.hypot(Q[j + 1][0] - Q[j][0], Q[j + 1][1] - Q[j][1]); j++; }
      let tu = Q[j][0], tv = Q[j][1];
      if (s < la) { const a = Q[Math.max(0, j - 3)], d = Math.hypot(tu - a[0], tv - a[1]) || 1; tu += ((tu - a[0]) / d) * (la - s); tv += ((tv - a[1]) / d) * (la - s); }
      const b = Math.atan2(tu - m.u, -(tv - m.v)), e = o.rev ? -ang(b - m.h - Math.PI) : ang(b - m.h);
      acc = acc * 0.6 + Math.max(-1, Math.min(1, e * 3.2)); const pw = acc > 0.7 ? 1 : acc < -0.7 ? -1 : 0; acc -= pw * 0.9;
      key('right', pw > 0); key('left', pw < 0);
      let left = 0; for (let k = i; k + 1 < Q.length; k++) left += Math.hypot(Q[k + 1][0] - Q[k][0], Q[k + 1][1] - Q[k][1]);
      const f = [Math.sin(m.h) * dir, -Math.cos(m.h) * dir], along = (end[0] - m.u) * f[0] + (end[1] - m.v) * f[1];
      if (left < 1.5) left = Math.max(0, along);
      const v = m.sp * dir, want = o.stop ? Math.min(top, Math.sqrt(2 * 1.6 * Math.max(0, left - 0.12))) : top;
      if (o.stop && left < 0.25) { key(dir > 0 ? 'up' : 'down', false); key('handbrake', true); if (Math.abs(m.sp) < 0.15) { if (++still > 10) { free(); return { ok: true, worst, m }; } } } else {
        still = 0; key('handbrake', false); const go = dir > 0 ? 'up' : 'down', br = dir > 0 ? 'down' : 'up';
        key(go, v < want - 0.25); key(br, v > want + 0.8 && Math.abs(v) > 0.8);
      }
      if (!o.stop && i >= Q.length - 2) { free(); return { ok: true, worst, m }; }
      T().step(2);
    }
    free(); return { ok: false, why: 'time', worst, m };
  }
  const wait = (sec, until) => { free(); key('handbrake', true); for (let i = 0; i < sec * 6; i++) { if (until && until()) break; T().step(10); } key('handbrake', false); };
  const next = () => { const i = (dbg() || {}).i; wait(12, () => { const d = dbg(); return !d || d.i !== i || d.phase === 'verdict' || d.phase === 'finish'; }); };
  const slalom = (us, w) => { const P = [], g = us[1] - us[0]; for (let u = us[0]; u <= us[us.length - 1] + 0.1; u += g / 6) P.push([u, 68 - w * Math.cos((Math.PI * (u - us[0])) / g)]); return P; };
  const SOUTH = [[15, 45], [13.6, 55], [15.4, 63.4], [20.5, 67.4]], NORTH = [[89, 66.6], [92.6, 60], [92.6, 48]];
  const F = () => { A('missions').trigger('interact'); };
  const RUN = {
    taxi(mid) { // mid — כבר בתחילת רצועת הסלאלום
      const L = [];
      L.push(drive([...(mid ? [] : SOUTH), ...slalom([30, 41, 52, 63, 74], 2), [82, 68], ...NORTH, [92.4, 36], [90.4, 27], [84, 21.6], [78, 20.4], [72.6, 20.35]], { sp: 6, stop: true })); next();
      L.push(drive([[68, 21.6], [60, 23.2], [52, 23.4], [40.6, 23.4]], { sp: 4, stop: true }));
      L.push(drive([[42.2, 23.35], [44.6, 22.45], [46.8, 21.2], [48.3, 20.65]], { sp: 1.6, rev: true, stop: true, la: 2.4 })); L.push(drive([[46.6, 20.5], [44.5, 20.42]], { sp: 1.2, stop: true, la: 2.2 })); L.push(drive([[46.8, 20.42]], { sp: 1.2, rev: true, stop: true })); next();
      L.push(drive([[47.6, 20.4]], { sp: 1.2, rev: true, stop: true })); L.push(drive([[44.6, 21.7], [40.5, 23.9], [35, 23.2], [30.6, 21.2], [27.7, 22.2], [27, 26], [27, 38]], { sp: 3.4, stop: true, la: 3.2 })); wait(2);
      L.push(drive([[27, 46], [26.8, 54], [24.6, 58.4], [19.6, 58.8], [16, 54], [15, 43]], { sp: 4, stop: true })); return L;
    },
    truck() {
      const L = [];
      L.push(drive([...SOUTH, ...slalom([30, 45, 60, 75], 2.6), [83, 68], ...NORTH.slice(0, 2), [92.6, 54], [92.6, 48.3]], { sp: 5, stop: true })); next();
      L.push(drive([[92.4, 38], [90, 28.6], [83, 23.4], [70, 23], [60, 23.4], [52, 26.4], [48, 33], [47.6, 40], [48.6, 45.6], [52.4, 49.4], [59, 50], [71, 50]], { sp: 4.5 })); next();
      L.push(drive([[79, 50], [86, 47.6], [88.4, 42], [85, 36.6], [77, 35], [70, 35]], { sp: 3.4, stop: true })); L.push(drive([[80, 35], [93.4, 35]], { sp: 1.8, rev: true, stop: true })); return L;
    },
    bus() {
      const L = [];
      L.push(drive([[14, 44], [11, 53], [11.6, 60.4], [16, 65.6], [21.5, 66.4], ...slalom([28, 46, 64, 82], 2.8), [89, 67.4], [94, 63], [95, 54], [93.6, 42], [91.6, 32], [87, 25], [81, 21.4], [77.5, 20.75]], { sp: 4.6, stop: true })); next();
      L.push(drive([[70, 21.4], [62, 22.4], [54.6, 25], [50, 29.6], [48.2, 35], [47.6, 41], [48.6, 46.4], [52.4, 50], [58, 50.8], [71, 50.4]], { sp: 3.6 })); next();
      L.push(drive([[80, 50.4], [87.6, 48], [91.8, 42], [92, 34], [88.6, 27.4], [81, 23.8], [70, 23.6], [55, 23.7], [41, 23.7]], { sp: 4, stop: true }));
      L.push(drive([[44, 23.4], [48, 22.2], [51, 21.2], [54.4, 20.85]], { sp: 1.6, rev: true, stop: true })); L.push(drive([[50.6, 20.8]], { sp: 1.2, stop: true })); return L;
    },
    tow(mid) { // mid — אחרי הסלאלום
      const L = [];
      L.push(drive([...(mid ? [] : [...SOUTH, ...slalom([30, 44, 58, 72], 2.4), [82, 68]]), ...NORTH, [91.6, 36], [88, 27.6], [80, 25], [73, 27], [66, 31.8], [60, 33.8], [54, 34]], { sp: 4.6, stop: true }));
      L.push(drive([[64, 34], [75.2, 34]], { sp: 1.7, rev: true, stop: true })); wait(1); F(); next();
      L.push(drive([[68, 32], [61, 28], [54.6, 26.8], [49.8, 29.4], [48, 35], [47.6, 42], [49.2, 47.6], [53.6, 50.4], [62, 50.2], [70, 50], [80, 50]], { sp: 2.8 }));
      // לאט קדימה, עד שהרכב הנגרר (ולא הגרר) באמצע המפרץ
      const car = () => { const d = dbg(), v = d && d.car && A('vehicles').get(d.car); return v ? v.x - LX : 999; };
      L.push(drive([[84, 50], [95, 50]], { sp: 1.6, until: () => car() > 76.3 })); wait(1.5); F(); return L;
    },
    emergency() {
      const L = [];
      L.push(drive([[14.6, 45], [14.2, 56], [17.6, 64], [24, 67], [40, 66], [55, 65], [70, 66], [82, 67], [89.2, 63.4], [92.5, 56], [92.5, 50], [92.4, 40], [91.2, 30.6]], { sp: 6.6 })); next();
      L.push(drive([[88, 26.2], [82, 24.6], [70, 24.5], [57, 24.5]], { sp: 14, until: () => (dbg().q || {}).go2 })); free(); key('down', true); for (let i = 0; i < 200 && me().sp > 0.3; i++) T().step(2); wait(1); next();
      L.push(drive([[38, 23], [30, 20.6], [22, 21], [16.6, 25.6], [14.6, 34], [14.4, 55], [17, 63.6], [21.5, 67.4], ...slalom([32, 46, 60, 74], 2.3), [82, 68], [89, 66], [92.4, 59], [92, 50], [88.6, 42.6], [82, 40], [73, 40]], { sp: 6, stop: true }));
      L.push(drive([[84, 40], [94.2, 40]], { sp: 1.8, rev: true, stop: true })); return L;
    },
  };
  window.__lic = { T, me, dbg, drive, wait, next, free, key, slalom, RUN, LX, LZ };
})();

// ערכת החדרים — הליכה: התנגשויות לפי קומה, מדרגות, חסימת המצלמה, ניווט לדמויות (A* על רשת 0.3 מ') וראות בין חדרים (דרך דלתות וזכוכית).
const R = 0.24, CS = 4, STEP = 0.5;

// גרם מעוגל (kit.js · arcStairs): 0 למטה, 1 למעלה, ‎-2 — לא עליו
export function arcT(A, x, z) {
  const dx = x - A.x, dz = z - A.z, r = Math.hypot(dx, dz); if (r < A.r0 + 0.2 || r > A.r1 - 0.2) return -2;
  const s = Math.sign(A.a1 - A.a0), L = Math.abs(A.a1 - A.a0); let a = (Math.atan2(dx, -dz) - A.a0) * s; while (a < -0.6) a += Math.PI * 2; while (a > Math.PI * 2 - 0.6) a -= Math.PI * 2;
  return a < 0 ? (a > -0.05 ? 0 : -2) : a <= L ? a / L : a <= L + (A.land || 0) ? 1 : -2;
}
export function createWalker(plan, cols) {
  const st = { x: 0, z: 0, y: 0, si: 0, yaw: 0, pitch: -0.05, eyeY: 1.62, speed: 0, seated: false, seatH: 0.46, onStair: null };
  const grids = cols.map((col) => {
    const g = new Map(), key = (i, j) => i * 8191 + j;
    const add = (x0, z0, x1, z1, it) => { for (let i = Math.floor((x0 - 0.4) / CS); i <= Math.floor((x1 + 0.4) / CS); i++) for (let j = Math.floor((z0 - 0.4) / CS); j <= Math.floor((z1 + 0.4) / CS); j++) { const k = key(i, j); let a = g.get(k); if (!a) g.set(k, a = []); a.push(it); } };
    for (const s of col.segs) add(Math.min(s[0], s[2]) - s[4], Math.min(s[1], s[3]) - s[4], Math.max(s[0], s[2]) + s[4], Math.max(s[1], s[3]) + s[4], { s });
    for (const b of col.boxes) { const e = Math.hypot(b.hw, b.hd); add(b.x - e, b.z - e, b.x + e, b.z + e, { b }); }
    return { near: (x, z) => g.get(key(Math.floor(x / CS), Math.floor(z / CS))), add(b) { const e = Math.hypot(b.hw, b.hd); add(b.x - e, b.z - e, b.x + e, b.z + e, { b }); } };
  });
  const segD2 = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz || 1e-9; let u = ((x - s[0]) * dx + (z - s[1]) * dz) / L; u = u < 0 ? 0 : u > 1 ? 1 : u; const px = s[0] + dx * u - x, pz = s[1] + dz * u - z; return px * px + pz * pz; };
  const boxD2 = (b, x, z) => { const dx = x - b.x, dz = z - b.z, lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c, qx = Math.max(Math.abs(lx) - b.hw, 0), qz = Math.max(Math.abs(lz) - b.hd, 0); return qx * qx + qz * qz; };
  function blocked(x, z, si = st.si, r = R) {
    const l = grids[si] && grids[si].near(x, z); if (!l) return false;
    for (const it of l) { if (it.s) { const q = r + it.s[4]; if (segD2(it.s, x, z) < q * q && !(it.s[5] && passUnder(it.s, x, z))) return true; } else if (!it.b.off && boxD2(it.b, x, z) < r * r * 0.8) return true; }
    return false;
  }
  // מתחת לגרם מעוגל גבוה עוברים: המעקה שלו חוסם רק מי שעליו, או מי שהראש שלו נתקע בו
  const passUnder = (s, x, z) => { const q = s[5], A = q.arc, dx = (s[0] + s[2]) / 2 - A.x, dz = (s[1] + s[3]) / 2 - A.z; let a = (Math.atan2(dx, -dz) - A.a0) * Math.sign(A.a1 - A.a0); while (a < -0.6) a += Math.PI * 2; void x; void z; const y = Math.min(1, a / Math.abs(A.a1 - A.a0)) * q.rise; return !st.onStair && st.y < 1 && y > 2.45; };
  const added = [], onBox = [];
  function roomAt(x, z, si = st.si) { const S = plan.storeys[si]; if (!S) return null; let best = null; for (const q of S.rooms) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { if (!best || (q.x1 - q.x0) * (q.z1 - q.z0) < (best.x1 - best.x0) * (best.z1 - best.z0)) best = q; } return best; }
  // מעבר לסף של דלת החוצה: 1.4 מ' של רצפה (הסף עצמו מוציא — kit_run.js)
  const outer = (S, x, z) => S.doors.some((D) => D.rooms.length === 1 && D.kind !== 'window' && !D.lock && (D.axis === 'x' ? Math.abs(x - D.x) < D.w / 2 - 0.1 && Math.abs(z - D.z) < 1.4 : Math.abs(z - D.z) < D.w / 2 - 0.1 && Math.abs(x - D.x) < 1.4));
  function ground(x, z, y) {
    for (const S of plan.storeys) for (const q of S.stairs) {
      const [x0, z0, x1, z1] = q.r; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      const t = q.arc ? arcT(q.arc, x, z) : q.dir === 'n' ? (z1 - z) / (z1 - z0) : q.dir === 's' ? (z - z0) / (z1 - z0) : q.dir === 'e' ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0), h = S.y + t * q.rise; if (t < 0) continue;
      if (Math.abs(h - y) <= STEP) return { y: h, si: t > 0.55 ? S.i + 1 : S.i, stair: q };
    }
    for (const S of plan.storeys) { if (Math.abs(S.y - y) > STEP) continue; const q = roomAt(x, z, S.i); if (!q && outer(S, x, z)) return { y: S.y, si: S.i, stair: null }; if (!q) continue; const h = q.floorHole; if (h && x > h[0] && x < h[2] && z > h[1] && z < h[3] && (!q.holeAt || q.holeAt(x, z))) continue; return { y: S.y, si: S.i, stair: null }; }
    return null;
  }
  const move = (x, z) => {
    const g = ground(x, z, st.y); if (!g) return false;
    const was = blocked(st.x, st.z, g.si);
    if (blocked(x, z, g.si) && !(was && deeper(x, z, g.si))) return false;
    st.x = x; st.z = z; st.y = g.y; st.si = g.si; st.onStair = g.stair; return true;
  };
  // אם כבר בתוך מכשול (קמנו מכיסא, דמות נעצרה עלינו) — מותר לזוז רק החוצה
  const pen = (x, z, si) => { let m = 1e9; for (const it of grids[si].near(x, z) || []) m = Math.min(m, it.s ? Math.sqrt(segD2(it.s, x, z)) - it.s[4] : it.b.off ? 1e9 : Math.sqrt(boxD2(it.b, x, z))); return m; };
  const deeper = (x, z, si) => { const b = nearestCenter(x, z, si); if (!b) return pen(x, z, si) > pen(st.x, st.z, si); return Math.hypot(x - b.x, z - b.z) > Math.hypot(st.x - b.x, st.z - b.z) && !(grids[si].near(x, z) || []).some((it) => it.s && segD2(it.s, x, z) < (R + it.s[4]) ** 2 * 0.8); };
  const nearestCenter = (x, z, si) => { for (const it of grids[si].near(st.x, st.z) || []) if (it.b && !it.b.off && boxD2(it.b, st.x, st.z) < R * R * 0.8) return it.b; return null; };
  return {
    st, blocked, ground, roomAt, addBox(si, b) { grids[si].add(b); added.push(b); for (const f of onBox) f(si, b); }, onBox: (f) => { onBox.push(f); },
    /** כניסה חדשה לאותו מבנה: בלי מכשולים שנוספו בביקור הקודם */
    fresh() { for (const b of added) b.off = true; added.length = 0; Object.assign(st, { speed: 0, seated: false, onStair: null, standAt: null, pitch: -0.05 }); },
    /** למצלמה: קירות, מדרגות ורהיטים גבוהים (מעל 1.5 מ') */
    camBlocked(x, z, y, r = 0.17) { const l = grids[st.si].near(x, z); if (!l) return !roomAt(x, z); const h = y - plan.storeys[st.si].y; for (const it of l) { if (it.s) { if (it.s[4] < 0.05) continue; const q = r + it.s[4]; if (segD2(it.s, x, z) < q * q) return true; } else if (it.b.top > 1.5 && it.b.top < 8 && it.b.top > h - 0.1 && !it.b.off && boxD2(it.b, x, z) < r * r) return true; } return !roomAt(x, z) && !st.onStair && !outer(plan.storeys[st.si], x, z); },
    place(x, z, yaw, si) { st.seated = false; st.x = x; st.z = z; if (Number.isFinite(yaw)) st.yaw = yaw; if (Number.isFinite(si)) { st.si = si; st.y = plan.storeys[si].y; } st.onStair = null; const g = ground(x, z, st.y); if (g) st.y = g.y; },
    step(f, s, run, turn, dt) {
      st.yaw += turn; const len = Math.hypot(f, s);
      if (len < 0.01) { st.speed = 0; return; }
      if (st.seated) { st.seated = false; if (st.standAt) { st.x = st.standAt.x; st.z = st.standAt.z; st.standAt = null; } }
      const v = run ? 4.6 : 2.2, k = (v * dt) / Math.max(1, len), dx = (Math.sin(st.yaw) * f + Math.cos(st.yaw) * s) * k, dz = (-Math.cos(st.yaw) * f + Math.sin(st.yaw) * s) * k, x0 = st.x, z0 = st.z;
      if (!move(st.x + dx, st.z + dz)) { const a = move(st.x + dx, st.z) && Math.abs(dx) > Math.abs(dz) * 0.3, b = !a && move(st.x, st.z + dz) && Math.abs(dz) > Math.abs(dx) * 0.3; if (!a && !b) { for (const q of [0.8, -0.8, 1.6, -1.6]) if (move(st.x + dx * 0.5 - dz * q, st.z + dz * 0.5 + dx * q)) break; } } // פינה: מתגלגלים סביבה במקום להיתקע
      const d = Math.hypot(st.x - x0, st.z - z0) / dt; st.speed = d < 0.15 ? 0 : Math.max(d, 0.8);
    },
    look(a, b) { st.yaw += a; st.pitch = Math.max(-1.1, Math.min(0.9, st.pitch + b)); },
    sit(p) { st.standAt = Number.isFinite(p.outX) ? { x: p.outX, z: p.outZ } : { x: st.x, z: st.z }; st.x = p.x; st.z = p.z; st.yaw = p.yaw; st.seated = true; st.seatH = p.seatH || 0.46; st.speed = 0; },
  };
}

// ---------- ניווט ----------
export function createNav(plan, W) {
  const C = 0.3, maps = [];
  const blank = (si) => { const S = plan.storeys[si], nx = Math.ceil((S.x1 - S.x0) / C), nz = Math.ceil((S.z1 - S.z0) / C); return { S, si, nx, nz, f: new Uint8Array(nx * nz), f0: null, g: new Float32Array(nx * nz), from: new Int32Array(nx * nz), mark: new Uint32Array(nx * nz), run: 0 }; };
  const fill = (M, j0, j1, i0 = 0, i1 = M.nx) => { const { S, si, nx, f } = M; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = S.x0 + (i + 0.5) * C, z = S.z0 + (j + 0.5) * C, r = W.roomAt(x, z, si); f[j * nx + i] = r && !W.blocked(x, z, si, 0.31) && !inStair(S, x, z) && !(r.floorHole && x > r.floorHole[0] && x < r.floorHole[2] && z > r.floorHole[1] && z < r.floorHole[3] && (!r.holeAt || r.holeAt(x, z))) ? 1 : 0; } };
  function map(si) {
    if (maps[si]) return maps[si];
    const M = blank(si); fill(M, 0, M.nz); M.f0 = M.f.slice();
    return (maps[si] = M);
  }
  // מכשול שנוסף אחרי הבנייה (כבאית, ניידת): מעדכנים רק את התאים שסביבו
  W.onBox((si, b) => { const M = maps[si]; if (!M) return; const e = Math.hypot(b.hw, b.hd) + 0.6, k = (v, o, n) => Math.max(0, Math.min(n, Math.floor((v - o) / C))); fill(M, k(b.z - e, M.S.z0, M.nz), k(b.z + e, M.S.z0, M.nz) + 1 > M.nz ? M.nz : k(b.z + e, M.S.z0, M.nz) + 1, k(b.x - e, M.S.x0, M.nx), Math.min(M.nx, k(b.x + e, M.S.x0, M.nx) + 1)); });
  const inStair = (S, x, z) => S.stairs.some((q) => (q.arc ? arcT(q.arc, x, z) > -1 : true) && x > q.r[0] && x < q.r[2] && z > q.r[1] && z < q.r[3]);
  const cell = (M, x, z) => { let i = Math.floor((x - M.S.x0) / C), j = Math.floor((z - M.S.z0) / C); if (i >= 0 && j >= 0 && i < M.nx && j < M.nz && M.f[j * M.nx + i]) return j * M.nx + i; for (let r = 1; r < 5; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < M.nx && jj < M.nz && M.f[jj * M.nx + ii]) return jj * M.nx + ii; } return -1; };
  const clear = (M, a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.2); for (let k = 1; k < n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n, i = Math.floor((x - M.S.x0) / C), j = Math.floor((z - M.S.z0) / C); if (!M.f[j * M.nx + i]) return false; } return true; };
  return {
    /** מסלול מנקודה לנקודה באותה קומה: [[x,z]…] (כולל היעד המדויק) או null */
    path(si, x0, z0, x1, z1) {
      const M = map(si), s = cell(M, x0, z0), t = cell(M, x1, z1); if (s < 0 || t < 0) return null;
      const run = ++M.run, H = [], tx = t % M.nx, tz = (t / M.nx) | 0, h = (c) => Math.hypot((c % M.nx) - tx, ((c / M.nx) | 0) - tz);
      const push = (c, f) => { H.push([f, c]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
      const pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let a = i * 2 + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[a][0] >= H[i][0]) break; [H[a], H[i]] = [H[i], H[a]]; i = a; } } return r; };
      M.g[s] = 0; M.from[s] = -1; M.mark[s] = run; push(s, h(s)); let ok = false, n = 0;
      while (H.length && n++ < 30000) { const [f, c] = pop(); if (c === t) { ok = true; break; } if (f > M.g[c] + h(c) + 1e-3) continue; const ci = c % M.nx, cj = (c / M.nx) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= M.nx || j >= M.nz) continue; const k = j * M.nx + i; if (!M.f[k] || (a && b && (!M.f[cj * M.nx + i] || !M.f[j * M.nx + ci]))) continue; const g = M.g[c] + (a && b ? 1.414 : 1); if (M.mark[k] === run && g >= M.g[k] - 1e-4) continue; M.mark[k] = run; M.g[k] = g; M.from[k] = c; push(k, g + h(k)); } }
      if (!ok) return null;
      const P = []; for (let c = t; c >= 0; c = M.from[c]) P.push([M.S.x0 + ((c % M.nx) + 0.5) * C, M.S.z0 + (((c / M.nx) | 0) + 0.5) * C]); P.reverse(); P[0] = [x0, z0]; P.push([x1, z1]);
      const O = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 24); while (j > i + 1 && !clear(M, P[i], P[j])) j--; O.push(P[j]); i = j; } return O;
    },
    /** בונה את מפות הניווט של כל הקומות, שורה־שורה (pause נושם) */
    async prepare(pause) { for (let si = 0; si < plan.storeys.length; si++) { if (maps[si]) continue; const M = blank(si); for (let j = 0; j < M.nz; j += 4) { fill(M, j, Math.min(M.nz, j + 4)); await pause(); } M.f0 = M.f.slice(); maps[si] = maps[si] || M; } },
    fresh() { for (const M of maps) if (M && M.f0) M.f.set(M.f0); },
    reset: (si) => { maps[si] = null; },
    free: (si, x, z) => { const M = map(si), i = Math.floor((x - M.S.x0) / C), j = Math.floor((z - M.S.z0) / C); return i >= 0 && j >= 0 && i < M.nx && j < M.nz && !!M.f[j * M.nx + i]; },
  };
}

// ---------- ראות: אילו חדרים רואים מנקודה (דרך פתחים, חיתוך זוויות) ----------
export function createSight(plan) {
  const ports = plan.storeys.map((S) => { const M = new Map(S.rooms.map((r) => [r.id, []])); const add = (p, w) => { for (const a of p.rooms) for (const b of p.rooms) if (a !== b && M.has(a)) M.get(a).push({ D: p, to: b, ax: p.x - (p.axis === 'x' ? w / 2 : 0), az: p.z - (p.axis === 'x' ? 0 : w / 2), bx: p.x + (p.axis === 'x' ? w / 2 : 0), bz: p.z + (p.axis === 'x' ? 0 : w / 2) }); }; for (const d of S.doors) add(d, d.w); for (const g of S.panes || []) add(g, g.w); return M; });
  // w — טריז מבט {lx, lz, rx, rz} (פחות מ-180°): רק מה שבכיוון הזה
  const within = (x, z, lx, lz, rx, rz) => lx * z - lz * x >= 0 && x * rz - z * rx >= 0;
  // האם הקו מ-(x, z) אל (px, pz) עובר רק דרך פתחים (עם שוליים של 0.55 מ' לכל צד, כי דמות רחבה) — מי שמאחורי קיר לא מצויר
  const M0 = 0.55;
  const sees = (si, x, z, room, px, pz, to) => {
    const M = ports[si]; if (!M || !M.has(room) || !M.has(to)) return true;
    const dx = px - x, dz = pz - z;
    const go = (id, path) => {
      if (id === to) return true; if (path.length > 7) return false;
      for (const p of M.get(id)) {
        if (p.D.shut || path.includes(p.to)) continue;
        const ex = p.bx - p.ax, ez = p.bz - p.az, L = Math.hypot(ex, ez) || 1, det = dx * ez - dz * ex, qx = p.ax - x, qz = p.az - z;
        let ok; if (Math.abs(det) < 1e-6) ok = Math.abs(qx * dz - qz * dx) < M0 * Math.hypot(dx, dz); // הקו מקביל לפתח
        else { const t = (qx * ez - qz * ex) / det, u = (qx * dz - qz * dx) / det * L; ok = t > -0.12 && t < 1.12 && u > -M0 && u < L + M0; }
        if (!ok) { const cx = Math.max(Math.min(p.ax, p.bx), Math.min(Math.max(p.ax, p.bx), x)), cz = Math.max(Math.min(p.az, p.bz), Math.min(Math.max(p.az, p.bz), z)); ok = Math.hypot(cx - x, cz - z) < 0.7; } // המצלמה בתוך הפתח
        if (!ok) { const cx = Math.max(Math.min(p.ax, p.bx), Math.min(Math.max(p.ax, p.bx), px)), cz = Math.max(Math.min(p.az, p.bz), Math.min(Math.max(p.az, p.bz), pz)); ok = Math.hypot(cx - px, cz - pz) < 0.7; } // הדמות בתוך הפתח
        if (ok && go(p.to, [...path, id])) return true;
      }
      return false;
    };
    return go(room, []);
  };
  const sight = (si, x, z, room, out, w = null) => {
    const M = ports[si]; if (!M || !room) return out; out.add(room);
    const go = (id, from, lx, lz, rx, rz, depth, path) => {
      for (const p of M.get(id) || []) {
        if (p.to === from || p.D.shut || path.includes(p.to)) continue; // shut — דלת אטומה סגורה: לא רואים דרכה
        let ax = p.ax - x, az = p.az - z, bx = p.bx - x, bz = p.bz - z; let near = false;
        { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1; let u = -(ax * dx + az * dz) / L; u = u < 0 ? 0 : u > 1 ? 1 : u; near = Math.hypot(ax + dx * u, az + dz * u) < 0.6; }
        if (near) { out.add(p.to); go(p.to, id, lx, lz, rx, rz, depth + 1, [...path, id]); continue; }
        if (ax * bz - az * bx < 0) { [ax, az, bx, bz] = [bx, bz, ax, az]; }
        if (w) { const ia = within(ax, az, lx, lz, rx, rz), ib = within(bx, bz, lx, lz, rx, rz); if (!ia && !ib && !within(lx, lz, ax, az, bx, bz)) continue; if (!ia) { ax = lx; az = lz; } if (!ib) { bx = rx; bz = rz; } }
        else if (lx != null) { if ((ax + bx) * (lx + rx) + (az + bz) * (lz + rz) <= 0) continue; if (ax * lz - az * lx > 0) { ax = lx; az = lz; } if (rx * bz - rz * bx > 0) { bx = rx; bz = rz; } if (ax * bz - az * bx <= 1e-6) continue; }
        out.add(p.to); if (depth < 9) go(p.to, id, ax, az, bx, bz, depth + 1, [...path, id]);
      }
    };
    if (w) go(room, null, w.lx, w.lz, w.rx, w.rz, 0, []); else go(room, null, null, 0, 0, 0, 0, []); return out;
  };
  return Object.assign(sight, { sees });
}

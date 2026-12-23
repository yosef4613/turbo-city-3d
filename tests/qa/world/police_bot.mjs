// ביקורת המשטרה (סבב 4, מכונה 61): "שחקן" שבורח במקשים בלבד (W/A/S/D/Space/Shift דרך אירועי מקלדת), עם זמן תגובה של אדם,
// ומד־מרדף שרץ בכל צעד: ניידות תקועות, במים, בתוך בניין, זו בתוך זו, קפיצות (העברה) ויצירה — ומה מהן מול המצלמה.
export function installBot() {
  const T = window.__TC3D;
  const PO = T.api('police'), PL = T.api('player'), V = T.api('vehicles'), CI = T.api('city'), W = T.api('world');
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const H = (dx, dz) => Math.atan2(dx, -dz);
  const down = new Set();
  const key = (c, on) => { if (on === down.has(c)) return; on ? down.add(c) : down.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  const up = () => { for (const c of [...down]) key(c, false); };
  const rg = CI.roadGraph();
  const nodes = new Map(rg.nodes.map((n) => [n.id, { ...n, links: [] }]));
  for (const e of rg.edges) { const p = e.pts && e.pts.length > 1 ? e.pts : [[nodes.get(e.a).x, nodes.get(e.a).z], [nodes.get(e.b).x, nodes.get(e.b).z]]; if (!nodes.has(e.a) || !nodes.has(e.b)) continue; nodes.get(e.a).links.push({ to: e.b, pts: p }); nodes.get(e.b).links.push({ to: e.a, pts: [...p].reverse() }); }
  let path = [], pi = 0, from = null, node = null, rev = 0, stuck = 0, lastPick = 0, row = 0, sx0 = 0, sz0 = 0;
  const cops = () => T.state().police.list.filter((u) => u.role !== 'leave');
  let copsC = [];
  function pick(P) {
    // הצומת הבא: קדימה ורחוק מהניידות (מה שרואים במפה הקטנה)
    let best = null, bs = -1e9;
    for (const l of node.links) {
      if (l.to === from && node.links.length > 1) continue;
      const q = l.pts[Math.min(l.pts.length - 1, 1)], h = H(q[0] - node.x, q[1] - node.z);
      const n = nodes.get(l.to);
      let s = Math.cos(wrap(h - P.heading)) * 60;
      if (n.links.length < 2) s -= 200;
      for (const c of copsC) { const d = Math.hypot(c.x - n.x, c.z - n.z); s -= 4000 / Math.max(20, d); }
      if (n.x < 150 || n.z < 150 || n.x > 3850 || n.z > 3850) s -= 60;
      if (s > bs) { bs = s; best = l; }
    }
    from = node.id; node = nodes.get(best.to);
    // נתיב ימני
    for (let i = 1; i < best.pts.length; i++) {
      const [ax, az] = best.pts[i - 1], [bx, bz] = best.pts[i]; const h = H(bx - ax, bz - az);
      path.push([bx + Math.cos(h) * 2.6, bz + Math.sin(h) * 2.6]);
    }
  }
  function begin() {
    const P = PL.position(); path = []; pi = 0;
    const r = CI.nearestRoad(P.x, P.z);
    let b = null, bd = 1e9;
    for (const n of nodes.values()) { const d = Math.hypot(n.x - P.x, n.z - P.z); const a = Math.abs(wrap(H(n.x - P.x, n.z - P.z) - P.heading)); const s = d + (a > 1.2 ? 400 : 0); if (s < bd) { bd = s; b = n; } }
    node = b; from = null; path.push([b.x, b.z]);
    return r;
  }
  function drive(vmax = 30) { // מ"ש
    const P = PL.position();
    if (pi > 60) { path.splice(0, pi - 5); pi = 5; }
    let ahead = 0; for (let i = pi; i + 1 < path.length; i++) ahead += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    let g = 0; while (ahead < 220 && g++ < 12) { const n0 = path.length; pick(P); for (let i = Math.max(1, n0); i < path.length; i++) ahead += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); }
    const sp = P.speed, look = 7 + Math.abs(sp) * 0.55;
    const fx = Math.sin(P.heading), fz = -Math.cos(P.heading);
    while (pi < path.length - 1) { const dx = path[pi][0] - P.x, dz = path[pi][1] - P.z, d = Math.hypot(dx, dz); if (d < look || (dx * fx + dz * fz < 0 && d < 40)) pi++; else break; }
    let cap = vmax, acc = 0, px = P.x, pz = P.z;
    for (let j = pi; j < path.length && acc < 150; j++) { const q = path[j], L = Math.hypot(q[0] - px, q[1] - pz); if (L > 1) { const a = Math.abs(wrap(H(q[0] - px, q[1] - pz) - P.heading)); if (a > 0.3) cap = Math.min(cap, Math.sqrt((10 * Math.pow(1.57 / a, 0.7)) ** 2 + 2 * 4.5 * Math.max(0, acc - 8))); } acc += L; px = q[0]; pz = q[1]; }
    let a = wrap(H(path[pi][0] - P.x, path[pi][1] - P.z) - P.heading);
    // רכב לפנים — סוטים ממנו
    for (const g of V.list()) { if (g.id === PL.vehicle()) continue; const dx = g.x - P.x, dz = g.z - P.z, al = dx * fx + dz * fz, si = dx * Math.cos(P.heading) + dz * Math.sin(P.heading); if (al > 1 && al < 10 + sp * 0.9 && Math.abs(si) < 2.6) { a += (si > 0 ? -1 : 1) * 0.16; if (al < 4 + sp * 0.35 && Math.abs(si) < 1.7) cap = Math.min(cap, Math.max(4, Math.abs(g.speed))); } }
    if (rev > 0) { rev -= 0.1; key('KeyW', false); key('KeyS', true); key('KeyA', a > 0); key('KeyD', a < 0); return; }
    if (Math.abs(sp) < 1) stuck += 0.1; else stuck = 0;
    // נתקע שוב באותו מקום — אחורה יותר זמן (כמו שחקן: פעם ראשונה קצת, אחר כך באמת יוצאים משם)
    if (stuck > 0.9) { stuck = 0; row = Math.hypot(P.x - sx0, P.z - sz0) < 12 ? Math.min(3, row + 1) : 0; sx0 = P.x; sz0 = P.z; rev = 1.5 + row * 0.8; }
    if (Math.abs(a) > 2 && Math.abs(sp) < 8) { key('KeyW', true); key('KeyS', false); key('KeyD', a > 0); key('KeyA', a < 0); return; }
    key('KeyW', sp < cap); key('KeyS', sp > cap + 3); key('KeyD', a > 0.05); key('KeyA', a < -0.05); key('ShiftLeft', sp > 14 && cap > 28 && Math.abs(a) < 0.1);
  }
  // ---- המד
  const inBox = (x, z, m) => (CI.collidersNear(x, z, 12) || []).some((b) => b.h > 3 && (b.y0 || 0) < 2 && x > b.minX + m && x < b.maxX - m && z > b.minZ + m && z < b.maxZ - m);
  function onScreen(x, z) {
    const cam = T.api('render').camera(); cam.updateMatrixWorld();
    const y = W.heightAt(x, z) + 1; const v = cam.position.clone().set(x, y, z);
    const e = cam.matrixWorld.elements; if ((x - cam.position.x) * -e[8] + (z - cam.position.z) * -e[10] <= 0) return 0; // מאחורי המצלמה
    const d = v.distanceTo(cam.position); v.project(cam);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || d > 300) return 0;
    const P = cam.position, D = Math.hypot(x - P.x, z - P.z);
    for (let s = 4; s < D - 3; s += 3) { const px = P.x + ((x - P.x) * s) / D, pz = P.z + ((z - P.z) * s) / D, py = P.y + ((y - P.y) * s) / D; if ((CI.collidersNear(px, pz, 6) || []).some((b) => px > b.minX && px < b.maxX && pz > b.minZ && pz < b.maxZ && py < (b.y1 != null ? b.y1 : b.h))) return 0; }
    return d;
  }
  const fresh = () => (window.__M = { t: 0, units: new Map(), jumps: [], spawns: [], gone: [], stuck: [], wet: [], wall: [], overlap: 0, maxU: 0, maxC: 0, lv: [], near: 0, dmg: 0, seenT: 0, roles: {}, heli: 0 });
  let M = fresh();
  function meter(dt) {
    M.t += dt; const s = T.state().police, P = PL.position();
    copsC = s.list.filter((u) => u.role !== 'leave');
    M.maxU = Math.max(M.maxU, s.total); M.maxC = Math.max(M.maxC, s.units); if (s.seen) M.seenT += dt; if (copsC.some((c) => Math.hypot(c.x - P.x, c.z - P.z) < 30)) M.near += dt; if (s.heli) M.heli = M.heli || +M.t.toFixed(1);
    for (const r in s.roles) M.roles[r] = Math.max(M.roles[r] || 0, s.roles[r]);
    if (!M.lv.length || M.lv.at(-1)[1] !== s.wanted) M.lv.push([+M.t.toFixed(1), s.wanted]);
    const ids = new Set();
    for (const u of s.list) {
      ids.add(u.vid); let m = M.units.get(u.vid); const d = Math.hypot(u.x - P.x, u.z - P.z);
      if (!m) { m = { x: u.x, z: u.z, st: 0, role: u.role }; M.units.set(u.vid, m); const v = onScreen(u.x, u.z); M.spawns.push({ t: +M.t.toFixed(1), role: u.role, d: Math.round(d), seen: Math.round(v) }); }
      const j = Math.hypot(u.x - m.x, u.z - m.z);
      if (j > 60 * dt + 3) M.jumps.push({ t: +M.t.toFixed(1), role: u.role, j: Math.round(j), d: Math.round(d), was: Math.round(onScreen(m.x, m.z)), now: Math.round(onScreen(u.x, u.z)) });
      m.x = u.x; m.z = u.z; m.role = u.role;
      if (u.role !== 'block' && Math.abs(u.sp) < 1 && d > 25) { m.st += dt; if (m.st > 5 && !m.rep) { m.rep = 1; M.stuck.push({ t: +M.t.toFixed(1), role: u.role, d: Math.round(d), x: u.x, z: u.z, scr: Math.round(onScreen(u.x, u.z)) }); } if (m.rep) M.stuck.at(-1).T = +m.st.toFixed(1); } else { m.st = 0; m.rep = 0; }
      if (W.isWater(u.x, u.z) && !CI.onRoad(u.x, u.z)) { if (!m.wet) { m.wet = 1; M.wet.push({ t: +M.t.toFixed(1), role: u.role, x: u.x, z: u.z }); } } else m.wet = 0;
      if (inBox(u.x, u.z, 0.6)) { if (!m.wall) { m.wall = 1; M.wall.push({ t: +M.t.toFixed(1), role: u.role, x: u.x, z: u.z, scr: Math.round(onScreen(u.x, u.z)) }); } } else m.wall = 0;
      for (const o of s.list) if (o.vid > u.vid && Math.hypot(o.x - u.x, o.z - u.z) < 1.4) M.overlap += dt;
    }
    for (const [id, m] of M.units) if (!ids.has(id)) { const v = onScreen(m.x, m.z); if (v) M.gone.push({ t: +M.t.toFixed(1), role: m.role, d: Math.round(v) }); M.units.delete(id); }
  }
  window.__BOT = {
    reset() { M = fresh(); path = []; pi = 0; rev = 0; stuck = 0; },
    key, up, begin, drive, meter, onScreen, cops,
    // n צעדים; כל 6 צעדים — החלטה; עוצרים כשהרמה 0 / מעצר
    run(sec, mode, vmax) {
      const T0 = M.t; if (mode === 'boatheli' && M.t < 1) M.boost = 1;
      while (M.t - T0 < sec) {
        if (mode === 'drive') drive(vmax); else if (mode === 'foot') window.__BOT.foot(); else if (mode === 'boat') window.__BOT.boat(); else up();
        T.stepOnly(6); meter(0.1); if (M.boost && M.boost < 4 && M.t > M.boost * 8) { M.boost++; PO.setWanted(3, 'test'); } // עבירות חוזרות עד שהמסוק מגיע
        const s = T.state().police;
        if (s.wanted === 0) { up(); return { end: s.releasing ? 'busted' : 'clear', t: +(M.t).toFixed(1) }; }
      }
      return { end: 'time', t: +M.t.toFixed(1) };
    },
    foot() { const P = PL.position(); if (!path.length) begin(); let g = 0; while (path.length - pi < 3 && g++ < 5) pick(P); while (pi < path.length - 1 && Math.hypot(path[pi][0] - P.x, path[pi][1] - P.z) < 6) pi++; const a = wrap(H(path[pi][0] - P.x, path[pi][1] - P.z) - (T.api('render').camera(), camYaw())); key('ShiftLeft', true); key('KeyW', Math.abs(a) < 1.9); key('KeyS', Math.abs(a) > 1.9); key('KeyD', a > 0.4 && a < 2.7); key('KeyA', a < -0.4 && a > -2.7); },
    boat() { key('KeyW', true); key('KeyA', (M.t % 14) < 2); },
    sum() { const o = { ...M }; delete o.units; o.overlap = +o.overlap.toFixed(1); o.seenT = +o.seenT.toFixed(1); return o; },
  };
  const camYaw = () => { const c = T.api('render').camera(); const e = c.matrixWorld.elements; return H(-e[8], -e[10]); };
}

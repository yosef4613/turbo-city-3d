// שחקן הבדיקה של הלוגיסטיקה (מוזרק לדף, אחרי helpers.js): נוהג, פורק ארגזים, קושר רצועות ונכנס ברוורס לרציף — עם המקשים ו-F.
(function () {
  const T = () => window.__TC3D, A = (n) => T().api(n), M = () => A('missions'), P = () => A('player'), V = () => A('vehicles');
  const scene = () => A('render').scene(), st = () => { let r = null; scene().traverse((o) => { if (o.name === 'logi-truck' && o.userData.st) r = o.userData.st; }); if (!r) { const y = scene().getObjectByName('depot-yard'); r = y ? y.userData.st : null; } return r; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const F = () => M().trigger('interact');
  const wait = (n, f) => { for (let i = 0; i < n; i++) { if (f && f()) return true; T().step(2); } return !f; };
  const money = () => A('economy').money(), r2 = (v) => Math.round(v * 100) / 100, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const count = (n) => { let c = 0; scene().traverse((o) => { if (o.name === n) c++; }); return c; };
  const cam = async (name, c) => {
    const R = A('render');
    for (const el of document.querySelectorAll('.phone-wrap')) el.style.visibility = 'hidden';
    if (c) R.setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6] || 52 });
    for (let i = 0; i < 6; i++) { T().step(1); T().render(); await sleep(40); }
    await window.__shot(name);
    if (c) R.setCameraOverride(null);
  };
  const W = (v, lx, lz) => ({ x: v.x + Math.cos(v.heading) * lx - Math.sin(v.heading) * lz, z: v.z + Math.sin(v.heading) * lx + Math.cos(v.heading) * lz });
  const out = () => { if (P().vehicle()) P().exit(true); T().step(4); };
  const into = (vid) => { const v = V().get(vid); P().teleport(v.x - Math.cos(v.heading) * 2, v.z - Math.sin(v.heading) * 2, v.heading); T().step(2); P().enter(vid); T().step(200); };
  const tele = (s, x, z, h) => { V().teleport(s.vid, { x, z, heading: h }); T().step(30); };
  const H = {
    prepare() {
      window.__jobs.prepare(); const f = () => M().jobs().find((x) => x.id === 'logistics'), o = { before: f() };
      o.startBefore = M().startJob('logistics'); M().license.grant('LIC-03'); o.after = f(); return o;
    },
    next() {
      out(); P().teleport(1141, 2536, 0); T().step(20);
      if (!M().startJob('logistics')) return null;
      wait(1500, () => !(M().active() && M().active().intro)); T().step(20);
      const s = st(); wait(100, () => s.built); const q = st(); if (q.mode !== 'heavy') into(q.vid); else { P().teleport(q.v.x - 1, q.v.z + 3.5, 0); T().step(20); }
      wait(100, () => q.t0 != null); return q.mode;
    },
    abort() { M().abort(); T().step(30); },
    async round(shots) {
      const m0 = money(), s = st(), o = { left: [], stops: [] }, left = () => s.crates.filter((c) => c.st === 'truck').length; o.left.push(left());
      for (let k = 0; k < 3; k++) {
        const g = M().active().target;
        tele(s, g.x, g.z, V().get(s.vid).heading); wait(20); const g2 = M().active().target; const pt = s.pt0; if (!pt) { o.noPoint = g2; break; }
        // חונים לאורך הכביש ליד נקודת הקבלה
        const h = pt.h + Math.PI / 2, v0 = { x: pt.x + Math.sin(pt.h) * 5.2, z: pt.z - Math.cos(pt.h) * 5.2 }; tele(s, v0.x, v0.z, h); wait(120, () => s.phase === 'unload'); o.stops.push(s.phase);
        out(); const v = V().get(s.vid);
        for (let c = 0; c < 2; c++) {
          let q = W(v, 0, 4.3); P().teleport(q.x, q.z, v.heading); T().step(15); if (s.rig.open < 0.6) { F(); T().step(90); T().render(); T().step(30); wait(40, () => { T().render(); return s.rig.open > 0.6; }); for (let i = 0; i < 40 && s.rig.open < 0.95; i++) { T().render(); await sleep(20); } }
          if (shots && k === 0 && c === 1) { q = W(v, 2.6, 8.6); const l = W(v, 0, 2.4); await cam('logistics_round', [q.x, v.y + 3.1, q.z, l.x, v.y + 1.7, l.z, 50]); }
          F(); T().step(20); o.left.push(left());
          if (shots && k === 0 && c === 1) { P().teleport(pt.x + Math.sin(pt.h) * 1.6, pt.z - Math.cos(pt.h) * 1.6, pt.h + Math.PI); T().step(30); await cam('logistics_shop', [pt.x - Math.sin(pt.h) * 2.5 - Math.cos(pt.h) * 5, pt.y + 2.6, pt.z + Math.cos(pt.h) * 2.5 - Math.sin(pt.h) * 5, pt.x + Math.sin(pt.h) * 0.8, pt.y + 0.9, pt.z - Math.cos(pt.h) * 0.8, 52]); }
          P().teleport(pt.x + Math.sin(pt.h) * 1.5, pt.z - Math.cos(pt.h) * 1.5, pt.h + Math.PI); T().step(15); F(); T().step(20);
        }
        o.doorShut = k < 2 ? st() && !!s.rig : o.doorShut; if (M().active()) into(s.vid);
      }
      wait(200, () => !M().active()); T().step(30); o.doorShut = !!o.doorShut; o.done = !M().active(); o.paid = money() - m0; return o;
    },
    async heavy(shots) {
      const m0 = money(), s = st(), o = {}, I = T().input, strap = () => { const g = M().active().target; P().teleport(g.x, g.z, 0); T().step(15); F(); T().step(110); };
      o.phase = s.phase; for (let i = 0; i < 3; i++) { strap(); if (shots && i === 1) { const v = V().get(s.vid), q = W(v, 5.6, 5.2), l = W(v, 0, 0.9); await cam('logistics_straps', [q.x, v.y + 3.2, q.z, l.x, v.y + 1.4, l.z, 50]); } }
      o.straps = s.straps.filter((q) => q.on).length; into(s.vid); o.p2 = s.phase;
      const v0 = V().get(s.vid), home = [v0.x, v0.z, v0.heading]; void home;
      // בעדינות: האצה קצרה ישר ועצירה בגלגול
      tele(s, 1104, 2550, Math.PI / 2); I.hold('up'); T().step(110); I.release('up'); T().step(180); o.gentle = r2(Math.hypot(s.off.x, s.off.z));
      // פרוע: מהר, הגה מלא ובלימה
      for (let k = 0; k < 4 && Math.hypot(s.off.x, s.off.z) < 0.17; k++) { tele(s, 1700, 3345, Math.PI / 2); I.hold('up'); T().step(330); I.hold('right'); T().step(50); I.release('right'); I.hold('left'); T().step(60); I.release('left'); I.release('up'); I.hold('down'); T().step(70); I.release('down'); I.hold('handbrake'); T().step(90); I.release('handbrake'); }
      o.wild = r2(Math.hypot(s.off.x, s.off.z)); o.tight = r2(s.tight); o.active = !!M().active(); if (!o.active) return o;
      if (shots) { T().render(); const v = V().get(s.vid), q = W(v, 2.2, 9), l = W(v, 0, 1); await cam('logistics_slip', [q.x, v.y + 3.8, q.z, l.x, v.y + 1.4, l.z, 50]); }
      { const v = V().get(s.vid); if (Math.abs(v.kmh) > 1) T().step(120); } F(); T().step(60); out(); o.fixPhase = s.phase; if (s.phase === 'fix') strap(); o.afterFix = r2(Math.hypot(s.off.x, s.off.z)); if (P().vehicle() !== s.vid) into(s.vid);
      const g = M().active().target; tele(s, g.x, g.z, 0); wait(200, () => s.phase === 'free'); o.p3 = s.phase; out();
      { const v = V().get(s.vid), q = W(v, 0, 4.4); P().teleport(q.x, q.z, v.heading); T().step(15); F(); T().step(100); o.dropped = s.phase === 'drop'; if (shots) { const a = W(v, 6.5, 6.5), l = W(v, 0, 3); await cam('logistics_drop', [a.x, v.y + 3.2, a.z, l.x, v.y + 0.9, l.z, 52]); } }
      wait(300, () => !M().active()); T().step(30); o.done = !M().active(); o.paid = money() - m0; return o;
    },
    async dock(shots) {
      const m0 = money(), s = st(), o = { rounds: 0, onDock: 0 }, I = T().input;
      for (let r = 0; r < 2; r++) {
        if (r) { I.hold('up'); T().step(240); I.release('up'); I.hold('handbrake'); T().step(80); I.release('handbrake'); o.away = !s.away; }
        const n = +/רציף (\d)/.exec(M().active().target.label)[1], z = [2537.5, 2544, 2550.5][n - 1];
        tele(s, 1116, z + 0.7, Math.PI / 2 + 0.07); // 12 מ' מהרציף, עם סטייה — מתקנים בנסיעה לאחור
        for (let i = 0; i < 2400 && s.phase === 'park'; i++) {
          const m = s.m, v = V().get(s.vid); if (!m) { T().step(1); continue; }
          // לאחור: זווית רצויה לפי הסטייה לצד
          const want = Math.max(-0.22, Math.min(0.22, m.lat * 0.14)), e = ang(want - m.ang); I.release('left'); I.release('right'); if (e > 0.012) I.hold('left'); else if (e < -0.012) I.hold('right');
          const top = m.dist > 4 ? 1.7 : m.dist > 1.4 ? 0.9 : 0.42; if (m.dist < 0.45) { I.release('down'); I.hold('handbrake'); } else if (v.speed > -top) I.hold('down'); else I.release('down');
          if (shots && !r && m.dist < 3 && !o.snap) { o.snap = 1; for (const k of ['down', 'left', 'right']) I.release(k); await cam('logistics_dock', [1111, 8.2, z + 8.5, 1102.5, 3.6, z - 0.4, 55]); }
          T().step(1);
        }
        for (const k of ['down', 'left', 'right', 'handbrake']) I.release(k);
        o['m' + r] = s.m && { d: r2(s.m.dist), l: r2(s.m.lat), a: r2(s.m.ang) }; if (s.phase !== 'move') break; o.rounds++;
        if (!r) { wait(170); T().render(); if (shots) await cam('logistics_unload', [1109, 7.5, z - 7.5, 1100.3, 4.2, z, 55]); wait(400, () => s.i === 1); o.onDock = s.moves.filter((q) => q.m.position.x < 1101 && q.m.position.x > 1095).length; } else wait(500, () => !M().active());
      }
      o.err = s.err; T().step(30); o.done = !M().active(); o.paid = money() - m0; return o;
    },
    async clean() {
      const o = {}; let m = null; for (let i = 0; i < 6 && m !== 'round'; i++) { m = H.next(); if (m !== 'round') H.abort(); }
      const s = st(), g = M().active().target; tele(s, g.x, g.z, 0); wait(20); const pt = s.pt0; tele(s, pt.x + Math.sin(pt.h) * 5.2, pt.z - Math.cos(pt.h) * 5.2, pt.h + Math.PI / 2); wait(120, () => s.phase === 'unload'); out();
      const v = V().get(s.vid), q = W(v, 0, 4.3); P().teleport(q.x, q.z, v.heading); T().step(15); F(); for (let i = 0; i < 60 && s.rig.open < 0.95; i++) { T().step(2); T().render(); await sleep(20); } F(); T().step(20); o.hand = !!s.hold; const vid = s.vid;
      H.abort(); T().step(30); T().render(); await sleep(50);
      o.yard = count('depot-yard'); o.truck = count('logi-truck'); o.shop = count('logi-shop'); o.panel = document.querySelectorAll('.tc-wh').length; o.act = P().action(); o.tow = V().get(vid) ? 1 : 0;
      o.solids = (A('city').collidersNear(1130, 2543, 60) || []).filter((b) => String(b.id).startsWith('depot-')).length;
      const a = P().position(), ax = a.x, az = a.z, I = T().input; I.hold('up'); T().step(60); I.release('up'); const b = P().position(); o.control = Math.hypot(ax - b.x, az - b.z) > 0.5; return o;
    },
  };
  window.__lg = H;
})();

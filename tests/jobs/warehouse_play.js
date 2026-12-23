// שחקן הבדיקה של המחסן (מוזרק לדף, אחרי helpers.js): נוהג במלגזה עם המקשים, מכניס את השיניים בנסיעה, ולוחץ F.
(function () {
  const T = () => window.__TC3D, A = (n) => T().api(n), M = () => A('missions'), P = () => A('player'), V = () => A('vehicles');
  const scene = () => A('render').scene(), st = () => { const y = scene().getObjectByName('depot-yard'); return y ? y.userData.st : null; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const F = () => M().trigger('interact');
  const wait = (n, f) => { for (let i = 0; i < n; i++) { if (f && f()) return true; T().step(2); } return !f; };
  const money = () => A('economy').money();
  const r2 = (v) => Math.round(v * 100) / 100;
  const count = (n) => { let c = 0; scene().traverse((o) => { if (o.name === n) c++; }); return c; };
  const cam = async (name, c) => {
    const R = A('render');
    for (const el of document.querySelectorAll('.phone-wrap')) el.style.visibility = 'hidden';
    if (c) R.setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6] || 52 });
    for (let i = 0; i < 6; i++) { T().step(1); T().render(); await sleep(40); }
    await window.__shot(name);
    if (c) R.setCameraOverride(null);
  };
  // נכנסים בנסיעה: מציבים את המלגזה back מטרים לפני המקום ונוסעים קדימה עם W
  function driveIn(o, h, back = 1.7) {
    const fk = st().fk, q = fk.poseFor(o, h), I = T().input;
    V().teleport(fk.vid, { x: q.x - Math.sin(h) * back, z: q.z + Math.cos(h) * back, heading: h });
    T().step(4);
    const left = () => { const p = fk.pose(); return (q.x - p.x) * Math.sin(h) - (q.z - p.z) * Math.cos(h); };
    return { go() { I.hold('up'); for (let i = 0; i < 400 && left() > 0.3; i++) T().step(1); I.release('up'); for (let i = 0; i < 60 && Math.abs(fk.speed) > 0.05; i++) T().step(1); return r2(left()); } };
  }
  const settle = () => wait(500, () => !st() || !st().fk || !st().fk.busy);
  function reverse(m) { const fk = st().fk, a = fk.pose(), I = T().input; I.hold('down'); for (let i = 0; i < 500; i++) { T().step(1); if (!st()) break; const p = fk.pose(); if (Math.hypot(p.x - a.x, p.z - a.z) > m) break; } I.release('down'); T().step(20); }
  const lift = (p, h) => { const d = driveIn(p, h).go(), t = st().fk.hint(); F(); settle(); return { d, t: t && t.text, got: !!(st() && st().fk.load) }; };
  // מניחים בתא: עומדים מולו, F עד הגובה, נכנסים, F
  function store(slot) {
    const s = st(), fk = s.fk, G = s.Y.G, dv = driveIn(slot, slot.h); let n = 0;
    while (n++ < 4 && slot.y - G > 0.2 && Math.abs(fk.forkY - (slot.y - G + 0.27)) > 0.08) { F(); settle(); }
    const d = dv.go(), t = fk.hint(); F(); settle(); reverse(2.2); settle(); return { d, t: t && t.text, n };
  }
  const row = () => [...document.querySelectorAll('.tc-wh .r span')].map((e) => e.textContent.replace('PAL-', ''));
  const H = {
    prepare() { window.__jobs.prepare(); H.fork0 = count('forklift') + count('depot-pallet'); return M().jobs().find((x) => x.id === 'warehouse'); },
    begin() {
      if (P().vehicle()) P().exit(); P().teleport(1141, 2536, 0); T().step(20);
      if (!M().startJob('warehouse')) return null;
      wait(1500, () => !(M().active() && M().active().intro)); T().step(20);
      const s = st(); if (s.fk) { const q = s.fk.pose(); P().teleport(q.x, q.z + 2, 0); T().step(2); P().enter(s.fk.vid); wait(200, () => s.phase === 'work'); T().step(160); }
      return s.mode;
    },
    abort() { M().abort(); T().step(30); },
    next() { return H.begin(); },
    async cert(shots) {
      const m0 = money(), mode = H.begin(), s = st(), fk = s.fk, I = T().input, out = { mode, tail: 0 };
      if (shots) { const q = fk.pose(); await cam('warehouse_forklift', [q.x - 3.5, 4.5, q.z + 3.5, q.x - 0.3, 3.4, q.z, 50]); }
      { // הזנב: סיבוב ימינה בנסיעה — הזנב נזרק שמאלה ביחס לכיוון שהיה
        const a = fk.pose(), tail = (q) => ({ x: q.x - Math.sin(q.h) * 1.3, z: q.z + Math.cos(q.h) * 1.3 }), t0 = tail(a); let mx = 0;
        I.hold('up'); T().step(20); I.hold('right'); for (let i = 0; i < 70; i++) { T().step(1); const t1 = tail(fk.pose()); mx = Math.max(mx, -((t1.x - t0.x) * Math.cos(a.h) + (t1.z - t0.z) * Math.sin(a.h))); }
        I.release('right'); I.release('up'); T().step(30); out.tail = r2(mx); V().teleport(fk.vid, { x: a.x, z: a.z, heading: a.h }); T().step(5);
      }
      for (let i = 0; i < 9000 && s.sub === 'cones'; i++) { // סלאלום עם המקשים, משער לשער
        const p = fk.pose(), t = s.pts[s.i], want = Math.atan2(t.x - p.x, -(t.z - p.z)), e = Math.atan2(Math.sin(want - p.h), Math.cos(want - p.h));
        I.release('left'); I.release('right'); if (e > 0.06) I.hold('right'); else if (e < -0.06) I.hold('left');
        if (fk.speed < (Math.abs(e) > 0.5 ? 0.9 : 1.9)) I.hold('up'); else I.release('up');
        T().step(1); if (shots && i === 260) await cam('warehouse_cert', [1152, 9, 2556, 1138, 2.6, 2545, 55]);
      }
      for (const k of ['up', 'left', 'right']) I.release(k); T().step(40);
      if (!st()) return { ...out, dead: true };
      out.gates = s.i; out.err = s.err; out.lift = lift(s.pal, -Math.PI / 2);
      V().teleport(fk.vid, fk.poseFor(s.drop, -Math.PI / 2)); T().step(5); F(); settle(); out.passed = !!s.passed;
      reverse(2); wait(400, () => !M().active()); T().step(30);
      out.done = !M().active(); out.paid = money() - m0; out.flag = !!M().flag('cert_fork'); return out;
    },
    async load(shots) {
      const m0 = money(), s = st(), out = {}, all = s.Y.site.pallets, tr = s.Y.truck, near = tr.slots.filter((q) => q.id[1] === 'A'), far = tr.slots.filter((q) => q.id[1] === 'B');
      T().step(4);
      const order = s.rows.map((o) => ({ ...o })), pick = (o) => all.find((p) => !p.slot && (o.n ? p.data.n === o.n : p.data.c.id === o.c.id));
      const ph = (p) => (p.z < 2540 ? Math.PI : 0); // השורה הצפונית — מצפון; הדרומית — מדרום
      const bad = all.find((p) => !order.some((o) => o.n === p.data.n || (!o.n && o.c.id === p.data.c.id))); // לא בהזמנה
      out.badLift = lift(bad, ph(bad)); out.badPut = store(near[3]); out.wrongErr = s.err;
      { const L = near[3], dv = driveIn(L, L.h); F(); settle(); dv.go(); F(); settle(); reverse(3); out.unloaded = !L.pal && s.fk.load === bad; F(); settle(); V().teleport(s.fk.vid, { x: 1112, z: 2552, heading: -Math.PI / 2 }); T().step(5); F(); settle(); reverse(2); out.dropped = !s.fk.load; }
      let k = 0; out.puts = [];
      for (const o of order) {
        const p = pick(o); lift(p, ph(p)); const slot = k < 3 ? near[k] : far[0]; k++;
        if (shots && k === 3) { driveIn(slot, slot.h); F(); settle(); const c = s.fk.pose(); await cam('warehouse_load', [c.x - 6.5, 6.2, c.z - 4.5, c.x + 1.6, 3.7, c.z + 2.4, 52]); }
        out.puts.push(store(slot).t);
      }
      out.rows = s.rows.map((r) => r.ok); V().teleport(s.fk.vid, { x: 1126, z: 2533, heading: -Math.PI / 2 }); T().step(10); out.leave = s.sub;
      if (shots) { for (let i = 0; i < 45; i++) { T().step(2); T().render(); await sleep(15); } const q = tr.grp.position; await cam('warehouse_leave', [q.x - 5, q.y + 4.6, q.z - 8.5, q.x + 1, q.y + 1.3, q.z, 52]); }
      wait(500, () => !M().active()); T().step(30); out.trackGone = tr.gone; out.done = !M().active(); out.paid = money() - m0; return out;
    },
    async racks(shots) {
      const m0 = money(), s = st(), out = { top: 0, puts: [] }; let snap = false;
      for (const p of s.mine) {
        const l = lift(p, 0), slot = s.Y.slot(p.data.to); out.top = Math.max(out.top, +slot.id[1]);
        if (shots && slot.id[1] === '3' && !snap) { snap = true; driveIn(slot, 0, 0.9); for (let i = 0; i < 3 && s.fk.forkY < 3; i++) { F(); settle(); } await cam('warehouse_racks', [slot.x + 5.5, 5.4, slot.z + 7.5, slot.x - 0.4, 4.7, slot.z + 0.6, 55]); F(); settle(); }
        const r = store(slot); out.puts.push(`${l.got} ${slot.id} ${r.t} ${slot.pal === p}`);
      }
      out.err = s.err; wait(300, () => !M().active()); T().step(30); out.done = !M().active(); out.paid = money() - m0; return out;
    },
    async pick(shots) {
      const m0 = money(), s = st(), out = { carried: 0 }, desk = () => { P().teleport(1142.6, 2530.0, 0); T().step(10); F(); T().step(20); };
      wait(100, () => s.phase === 'work'); desk(); out.gun = s.sub;
      for (const n of row()) {
        const p = s.Y.site.pallets.find((q) => q.data.n === n); P().teleport(p.x, p.z + 1.25, 0); T().step(30);
        if (shots && out.carried === 1) await cam('warehouse_pick', [p.x + 2.6, 4.5, p.z + 3.1, p.x, 3.7, p.z + 0.5, 48]);
        F(); T().step(20); if (s.hand === 'box') out.carried++; desk();
      }
      out.sub = s.sub; desk(); wait(100, () => !M().active()); T().step(30); out.done = !M().active(); out.paid = money() - m0; out.act = P().action(); return out;
    },
    async strikes() {
      const out = {}; let m = null; for (let i = 0; i < 6 && m !== 'pick'; i++) { m = H.begin(); if (m !== 'pick') H.abort(); }
      const s = st(); wait(100, () => s.phase === 'work'); P().teleport(1142.6, 2530.0, 0); T().step(10); F(); T().step(20);
      const list = row(), bad = s.Y.site.pallets.find((q) => !list.includes(q.data.n));
      P().teleport(bad.x, bad.z + 1.25, 0); T().step(30); for (let i = 0; i < 3; i++) { F(); T().step(12); }
      out.err = s.err; T().step(20); out.failed = !M().active() && T().events(200).some((e) => e.type === 'mission:failed'); try { A('ui').closeChoice('missions:retry'); } catch { /* */ } return out;
    },
    async clean() {
      const out = {}; T().step(60); let m = null; for (let i = 0; i < 6 && (!m || m === 'pick'); i++) { m = H.begin(); if (m === 'pick') H.abort(); }
      const s = st(), p = s.Y.site.pallets.find((q) => q.data && !q.slot && !q.fixed); lift(p, p.z < 2540 ? Math.PI : 0); out.hadLoad = !!s.fk.load; T().step(5);
      H.abort(); T().step(30); T().render();
      out.yard = count('depot-yard'); out.fork = count('forklift') + count('depot-pallet') - H.fork0; out.named = [count('forklift'), count('depot-pallet'), H.fork0]; out.panel = document.querySelectorAll('.tc-wh').length;
      out.solids = (A('city').collidersNear(1130, 2543, 60) || []).filter((b) => String(b.id).startsWith('depot-')).length; out.vid = P().vehicle();
      const a = P().position(), ax = a.x, az = a.z, I = T().input; I.hold('up'); T().step(60); I.release('up'); const b = P().position(); out.control = Math.hypot(ax - b.x, az - b.z) > 0.5; return out;
    },
  };
  window.__wh = H;
})();

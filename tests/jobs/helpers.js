// עזרים לבדיקות העבודות (tests/jobs/*.mjs) — נטען כטקסט ומוזרק לדף (page.addScriptTag), כמו tests/missions/solver.js.
(function () {
  const T = () => window.__TC3D;
  const A = (n) => T().api(n);
  const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const fwd = (h) => ({ x: Math.sin(h), z: -Math.cos(h) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const scene = () => A('render').scene();
  const objective = () => { const a = A('missions').active(); return a ? a.objective : ''; };
  const cond = () => { const m = /מצב (?:הרכב|הפצוע) (\d+)%/.exec(objective()); return m ? +m[1] : null; };
  const phase = () => { const a = A('missions').active(); return a ? a.phase : null; };

  // נקודה במודל של רכב → עולם
  function wp(vid, x, y, z) {
    const g = A('vehicles').object3d(vid);
    if (!g) return null;
    g.updateMatrixWorld();
    const v = g.position.clone().set(x, y, z);
    g.localToWorld(v);
    return v;
  }
  // הגבהה של קצה: הפרש הגובה בין שני קצות הרכב (במודל — ציר Z)
  function pitchOf(vid) {
    const sp = A('vehicles').spec(A('vehicles').get(vid).type) || { len: 4.5 };
    const a = wp(vid, 0, 0, sp.len / 2), b = wp(vid, 0, 0, -sp.len / 2);
    if (!a || !b) return null;
    const dy = a.y - b.y;
    return { dy: Math.round(dy * 100) / 100, deg: Math.round((Math.asin(Math.max(-1, Math.min(1, dy / sp.len))) * 1800) / Math.PI) / 10 };
  }

  const H = {
    prepare() {
      const M = A('missions'), EC = A('economy');
      T().step(30);
      for (const f of ['jobs:delivery', 'jobs:taxi', 'jobs:tow', 'jobs:ambulance', 'jobs:races', 'jobs:photo']) EC.unlock(f);
      for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15']) M.start(id, { force: true }) && M.complete();
      if (T().setTime) T().setTime(11);
      T().step(40);
    },
    enterRole() {
      const M = A('missions'), P = A('player'), V = A('vehicles');
      for (let g = 0; g < 200; g++) {
        const a = M.active();
        if (!a) return false;
        if (a.intro) { T().step(20); continue; }
        if (a.need === 'role' || a.need === 'vehicle') {
          const vid = a.needVid || V.nearest(P.position().x, P.position().z, 30);
          const v = V.get(vid);
          if (P.vehicle()) P.exit();
          P.teleport(v.x + 1.2, v.z, v.heading);
          T().step(1);
          P.enter(vid);
          T().step(4);
          continue;
        }
        return true;
      }
      return false;
    },
    // truck — העבודה בכלי אחר (למשל turbo_tow): מגיעים אליה כשיושבים בו, והמשימה מקבלת אותו כמו אצל שחקן
    startJob(job, truck) {
      const M = A('missions');
      if (truck) {
        const P = A('player'), V = A('vehicles'), p = P.position(), n = A('city').nearestRoad(p.x, p.z, 300);
        if (P.vehicle()) P.exit(true);
        const id = V.spawn(truck, { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none' });
        P.teleport(n.x + 2, n.z, n.heading || 0); T().step(2); P.enter(id); for (let k = 0; k < 60 && P.vehicle() !== id; k++) T().step(6);
        if (P.vehicle() !== id) return { ok: false, why: 'truck' };
      }
      if (!M.startJob(job)) return { ok: false, why: 'startJob' };
      if (!H.enterRole()) return { ok: false, why: 'role' };
      return { ok: true };
    },
    stuckCar() {
      const a = A('missions').active();
      const P = A('player'), V = A('vehicles');
      const tg = a && a.target;
      if (H._car && V.get(H._car)) return H._car;
      H._car = tg ? V.nearest(tg.x, tg.z, 6, (v) => v.id !== P.vehicle()) : null;
      return H._car;
    },
    // ---------- גרר ----------
    async towLook() {
      const V = A('vehicles');
      const car = H.stuckCar();
      for (let i = 0; i < 40 && !scene().getObjectByName('tow-owner'); i++) { await sleep(100); T().render(); }
      const c = V.get(car);
      const S = scene();
      const hood = S.getObjectByName('tow-hood');
      const tri = S.getObjectByName('tow-triangle');
      const lamps = []; S.traverse((o) => { if (o.name === 'tow-lamp') lamps.push(o); });
      const mats = new Set();
      for (let i = 0; i < 70; i++) { T().render(); if (lamps[0]) mats.add(lamps[0].material.uuid); }
      const owner = S.getObjectByName('tow-owner');
      return {
        hoodOpen: hood ? Math.round(Math.abs(hood.rotation.x) * 100) / 100 : 0,
        triangle: !!(tri && tri.visible), triDist: tri ? Math.round(Math.hypot(tri.position.x - c.x, tri.position.z - c.z) * 10) / 10 : null,
        lamps: lamps.length, blinks: mats.size >= 2,
        owner: !!owner, ownerDist: owner ? Math.round(Math.hypot(owner.position.x - c.x, owner.position.z - c.z) * 10) / 10 : null,
      };
    },
    // הגרר בגב מול חזית הרכב, במרחק gap בין הפגושים
    towPark(gap = 1.6, turn = 0) {
      const V = A('vehicles'), P = A('player');
      const c = V.get(H.stuckCar()), tv = V.get(P.vehicle());
      const d = (V.spec(c.type).len || 4.5) / 2 + (V.spec(tv.type).len || 6.8) / 2 + gap;
      P.teleport(c.x + Math.sin(c.heading) * d, c.z - Math.cos(c.heading) * d, c.heading + turn);
      T().step(40);
    },
    towHook() {
      const M = A('missions'), V = A('vehicles'), P = A('player');
      const out = {};
      H.towPark(1.6, Math.PI / 2);
      out.crossPhase = phase();
      M.trigger('interact'); T().step(5);
      out.crossHooked = phase() === 'hooking';
      out.cross = { phase: phase(), obj: objective() };
      H.towPark(1.6, 0);
      out.alignedPhase = phase(); out.alignedObj = objective();
      M.trigger('interact');
      const S = scene(), seen = (n) => !!(S.getObjectByName(n) || {}).visible, lift = () => V.get(H.stuckCar()).y - V.get(P.vehicle()).y;
      out.climb = 0; out.jump = 0; let y0 = lift();
      for (let i = 0; i < 44; i++) {
        T().step(5); T().render();
        const pt = pitchOf(H.stuckCar()), y = lift();
        out.climb = Math.max(out.climb, pt ? Math.round(Math.abs(pt.deg) * 10) / 10 : 0); out.jump = Math.max(out.jump, Math.round(Math.abs(y - y0) * 100) / 100); y0 = y;
        if (i === 14) { out.hookingPhase = phase(); out.rampVisible = seen('tow-ramp'); out.wireVisible = seen('tow-wire'); }
      }
      out.deck = Math.round(lift() * 100) / 100; out.straps = seen('tow-strap'); out.rampAfter = seen('tow-ramp');
      const pt = pitchOf(H.stuckCar()); out.flat = pt ? Math.round(Math.abs(pt.deg) * 10) / 10 : 99;
      out.phaseAfter = phase(); out.objAfter = objective();
      out.ownerAfter = !!S.getObjectByName('tow-owner');
      return out;
    },
    // מיקום הנגרר ביחס לגרר: מאחור (לאורך) ולצד
    rel() {
      const V = A('vehicles'), P = A('player');
      const t = V.get(P.vehicle()), c = V.get(H.stuckCar());
      const f = fwd(t.heading);
      const dx = t.x - c.x, dz = t.z - c.z;
      return { up: Math.round((c.y - t.y) * 100) / 100, behind: Math.round((dx * f.x + dz * f.z) * 10) / 10, lat: Math.round(Math.abs(dx * f.z - dz * f.x) * 10) / 10, art: Math.round(Math.abs(ang(c.heading, t.heading)) * 573) / 10 };
    },
    towDrive() {
      const I = T().input, P = A('player');
      const out = {};
      const p0 = P.position();
      I.hold('up'); T().step(150); I.release('up'); T().step(20);
      out.straight = H.rel();
      out.condBefore = cond();
      let maxArt = 0, far = 0, low = 9;
      const see = () => { const r = H.rel(); maxArt = Math.max(maxArt, r.art); far = Math.max(far, Math.abs(r.behind) + r.lat); low = Math.min(low, r.up); };
      I.hold('up'); T().step(60);
      I.hold('left');
      for (let k = 0; k < 40; k++) { T().step(4); see(); }
      I.release('left');
      I.hold('right');
      for (let k = 0; k < 30; k++) { T().step(4); see(); }
      I.release('right'); I.release('up');
      I.hold('down'); T().step(90); I.release('down'); T().step(30);
      const p1 = P.position();
      out.moved = Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z));
      out.maxArt = Math.round(maxArt); out.far = Math.round(far * 100) / 100; out.low = low;
      out.condAfterTurn = cond();
      out.phase = phase();
      return out;
    },
    towDrop() {
      const M = A('missions'), P = A('player'), EC = A('economy');
      const out = {};
      const a = M.active();
      const tg = a.target;
      const before = EC.money();
      P.teleport(tg.x, tg.z, P.position().heading);
      T().step(40);
      out.dropPhase = phase(); out.dropObj = objective();
      M.trigger('interact');
      const car = H.stuckCar(), y1 = A('vehicles').get(car).y;
      // עד סוף ההורדה (ליד קיר הגרר מתקדם, וזה לוקח יותר): השיפוע הגדול בדרך, ואיפה הרכב עמד כשהגיע לקרקע
      const c0 = A('vehicles').get(car), t0 = A('vehicles').get(P.vehicle());
      out.midPitch = null; let n = 0;
      while (phase() === 'lowering' && n < 600) { T().step(6); n += 6; if (n % 18 === 0) { T().render(); const q = pitchOf(car); if (q && (!out.midPitch || Math.abs(q.deg) > Math.abs(out.midPitch.deg))) out.midPitch = q; } }
      out.ticks = n; const cA = A('vehicles').get(car); T().step(40); T().render();
      { const c1 = A('vehicles').get(car), t1 = A('vehicles').get(P.vehicle()), f = (a, b) => (a && b ? Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 100) / 100 : null); out.pushed = f(c1, cA); out.carMoved = f(c1, c0); out.truckMoved = f(t1, t0); }
      out.carPitch = pitchOf(car);
      const c = A('vehicles').get(car), tv = A('vehicles').get(P.vehicle());
      out.carFlat = !!out.carPitch && Math.abs(out.carPitch.deg) < 3 && !!c && y1 - c.y > 0.8;
      out.gap = c && tv ? Math.round(Math.hypot(c.x - tv.x, c.z - tv.z) * 10) / 10 : null;
      T().step(40);
      out.done = !M.active() && T().events(300).some((e) => e.type === 'mission:completed' && e.payload.id === 'job:tow');
      out.pay = EC.money() - before;
      const h = EC.history(20).find((x) => /job:tow:time/.test(JSON.stringify(x)));
      out.bonus = h ? h.amount || h.delta || 1 : 0;
      return out;
    },
    // ---------- אמבולנס ----------
    async ambLook() {
      const S = scene();
      for (let i = 0; i < 50 && !S.getObjectByName('amb-patient'); i++) { await sleep(100); T().render(); }
      for (let i = 0; i < 30; i++) { let n = 0; S.traverse((o) => { if (o.name === 'amb-medic') n++; }); if (n >= 2) break; await sleep(100); }
      T().render();
      const P = S.getObjectByName('amb-patient');
      const a = A('missions').active();
      const tg = a && a.target;
      const body = P && P.children[0];
      let medics = 0; S.traverse((o) => { if (o.name === 'amb-medic') medics++; });
      const pv = A('player').vehicle();
      return {
        patient: !!P, look: P ? P.userData.look : null, visible: !!(P && P.visible),
        lying: body ? Math.round(body.rotation.x * 100) / 100 : null,
        onRoad: P ? A('city').heightOnRoad(P.position.x, P.position.z) != null : null,
        dist: P && tg ? Math.round(Math.hypot(P.position.x - tg.x, P.position.z - tg.z) * 10) / 10 : null,
        medics, siren: pv ? !!(A('vehicles').telemetry(pv) || {}).siren : null,
      };
    },
    // טעינה: נעמדים ליד הפצוע ועוקבים אחרי האנימציה. abortAt — זזים באמצע (שנ') כדי לבדוק שמתחילים מחדש
    ambLoad(opts) {
      opts = opts || {};
      const M = A('missions'), P = A('player'), V = A('vehicles');
      const S = scene();
      const a = M.active();
      const tg = a.target;
      const out = { seen: { stretcher: false, medicsWalk: false, onStretcher: false } };
      if (tg) { P.teleport(tg.x, tg.z, P.position().heading); T().step(30); }
      out.phase0 = phase(); out.obj0 = objective();
      const pv = P.vehicle();
      out.sirenAtScene = !!(V.telemetry(pv) || {}).siren;
      for (let k = 0; k < 200 && phase() === 'load'; k++) {
        T().step(6);
        const st = S.getObjectByName('amb-stretcher'), pt = S.getObjectByName('amb-patient');
        if (st && st.visible) out.seen.stretcher = true;
        let mv = 0; S.traverse((o) => { if (o.name === 'amb-medic' && o.visible) mv++; });
        if (mv >= 2) out.seen.medicsWalk = true;
        if (st && st.visible && pt && pt.visible && pt.position.y - st.position.y > 0.6) out.seen.onStretcher = true;
        if (opts.abortAt && k * 0.1 >= opts.abortAt) { const v = V.get(pv); V.teleport(pv, { x: v.x + Math.sin(v.heading) * 6, z: v.z - Math.cos(v.heading) * 6, heading: v.heading }); T().step(4); out.afterAbort = T().events(60).filter((e) => e.type === 'job:ambulance-load').map((e) => e.payload.state).pop(); return out; }
        if (opts.shotAt && out.seen.onStretcher && k * 0.1 >= opts.shotAt) { out.paused = true; return out; }
      }
      out.phase1 = phase(); out.obj1 = objective();
      out.sirenAfter = !!(V.telemetry(pv) || {}).siren;
      return out;
    },
    // עצירה בנתיב הנגדי, בתוך העיגול המסומן (7 מ' ממרכז הכביש, בצד הרחוק מהפצוע) — גם שם מתחילה הטעינה
    ambFarLane() {
      const tg = A('missions').active().target, P = A('player'), V = A('vehicles'), q = scene().getObjectByName('amb-patient').position;
      const d = Math.hypot(q.x - tg.x, q.z - tg.z), x = tg.x - ((q.x - tg.x) / d) * 7, z = tg.z - ((q.z - tg.z) / d) * 7, h = A('city').nearestRoad(tg.x, tg.z, 60).heading;
      P.teleport(x, z, h + Math.PI); T().step(40);
      const out = { phase: phase(), far: Math.round(Math.hypot(q.x - x, q.z - z) * 10) / 10 }, v = V.get(P.vehicle());
      V.teleport(P.vehicle(), { x: v.x + Math.sin(h) * 45, z: v.z - Math.cos(h) * 45, heading: h }); T().step(10); // חוזרים לנסיעה
      out.back = phase();
      return out;
    },
    ambFinishLoad() { for (let k = 0; k < 200 && phase() === 'load'; k++) T().step(6); return phase(); },
    // נסיעה עדינה מול בלימת חירום — מצב הפצוע
    ambDrive() {
      const I = T().input;
      const out = { c0: cond() };
      I.hold('up'); T().step(70); I.release('up'); T().step(160);
      out.gentle = cond();
      // הפגיעה תלויה במהירות שבה בולמים (ambulance.feel: עד 30 קמ"ש — עדין, מ-80 — חד), לכן בולמים מ-80
      // על שדרות העצמאות — 340 מ' ישרים, כדי שרק הבלימה תיבדק ולא פנייה או מכה; hits — התנגשויות (צריך 0)
      { const q = A('city').nearestRoad(2005, 1827, 60); A('vehicles').teleport(A('player').vehicle(), { x: q.x, z: q.z, heading: q.heading }); T().step(90); out.gentle = cond(); }
      const pv = A('player').vehicle(), t0 = T().state().t;
      I.hold('up'); I.hold('boost'); for (let i = 0; i < 90 && A('player').position().kmh < 80; i++) T().step(5); I.release('boost'); I.release('up');
      out.kmh = A('player').position().kmh;
      I.hold('down'); I.hold('handbrake'); T().step(180); I.release('down'); I.release('handbrake'); T().step(10);
      out.braked = cond();
      out.hits = T().events(400).filter((e) => e.type === 'vehicle:collision' && e.payload.vid === pv && (e.t == null || e.t >= t0)).length;
      out.obj = objective();
      return out;
    },
    ambUnload(opts) {
      // r4-inside-kit: בלי העמוד הזמני — הדלת האמיתית של המיון
      const erDoor = () => { const RM = A('city').rooms && A('city').rooms(), d = RM && RM.door('hospital', 'er'); return d ? { position: { x: d.wx, z: d.wz } } : null; };
      opts = opts || {};
      const M = A('missions'), P = A('player'), S = scene();
      const a = M.active();
      const step0 = a.stepId;
      const tg = a.target;
      const out = { seen: { towardDoor: false } };
      P.teleport(tg.x, tg.z, P.position().heading);
      T().step(30);
      out.phase0 = phase(); out.obj0 = objective();
      out.sign = !!S.getObjectByName('amb-sign');
      let d0 = null;
      for (let k = 0; k < 200 && M.active() && M.active().stepId === step0; k++) {
        T().step(6);
        const st = S.getObjectByName('amb-stretcher'), sg = S.getObjectByName('amb-sign') || erDoor();
        if (st && st.visible && sg) {
          const d = Math.hypot(st.position.x - sg.position.x, st.position.z - sg.position.z);
          if (d0 == null) d0 = d;
          if (d < d0 - (sg.position && !sg.isObject3D ? 6 : 2)) out.seen.towardDoor = true; // הדלת האמיתית רחוקה יותר — מצלמים כשהאלונקה כבר קרובה אליה
          if (opts.shot && out.seen.towardDoor) { out.paused = true; return out; }
        }
      }
      const ev = T().events(200).filter((e) => e.type === 'job:patient-delivered');
      out.delivered = ev.length ? ev[ev.length - 1].payload : null;
      out.next = M.active() ? M.active().stepId : null;
      return out;
    },
    ambContinue() { const S = scene(); const M = A('missions'); const id = M.active().stepId; for (let k = 0; k < 200 && M.active() && M.active().stepId === id; k++) T().step(6); return M.active() ? M.active().stepId : null; },
    // ---------- מצלמה לצילומים ----------
    camAt(kind) {
      // r4-inside-kit: מפרץ האמבולנסים האמיתי — מהצד, כך שרואים את האלונקה נכנסת בדלת
      if (kind === 'hospital') { const RM = A('city').rooms && A('city').rooms(), d = RM && RM.door('hospital', 'er'); if (d) { const y = A('world').heightAt(d.x, d.z); A('render').setCameraOverride({ x: d.x + 11, y: y + 4.2, z: d.z - 7, lx: d.x - 1, ly: y + 0.9, lz: d.z - 2.5, fov: 55 }); T().step(4); return; } }
      const V = A('vehicles'), P = A('player'), C = A('city');
      const pv = P.vehicle() ? V.get(P.vehicle()) : null;
      const car = H._car && V.get(H._car);
      // המרחק מהכביש הקרוב (קווי האמצע של רשת הכבישים)
      const G = (C && C.roadGraph && C.roadGraph()) || { edges: [] };
      const roadDist = (x, z) => {
        let best = 1e9;
        for (const e of G.edges || []) {
          const P = e.pts || [];
          for (let i = 1; i < P.length; i++) {
            const ax = P[i - 1][0], az = P[i - 1][1], bx = P[i][0], bz = P[i][1];
            if (Math.min(ax, bx) > x + 80 || Math.max(ax, bx) < x - 80 || Math.min(az, bz) > z + 80 || Math.max(az, bz) < z - 80) continue;
            const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
            best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
          }
        }
        return best;
      };
      // מבין שני הצדדים — זה שקרוב יותר לאמצע הכביש (בלי עצים ועמודים של המדרכה)
      const pick = (c0, h, side, back, y) => {
        const f = fwd(h), r = { x: Math.cos(h), z: Math.sin(h) };
        const cand = [1, -1].map((sg) => ({ x: c0.x + r.x * side * sg + f.x * back, y, z: c0.z + r.z * side * sg + f.z * back }));
        return roadDist(cand[0].x, cand[0].z) <= roadDist(cand[1].x, cand[1].z) ? cand[0] : cand[1];
      };
      let at = null, look = null;
      if (kind === 'stuck' && car) {
        const f = fwd(car.heading);
        at = pick({ x: car.x - f.x * 13, z: car.z - f.z * 13 }, car.heading, 3.2, -9, car.y + 1.9);
        look = { x: car.x - f.x * 6, y: car.y + 0.5, z: car.z - f.z * 6 };
      } else if (kind === 'hospital' && pv) {
        // מאחורי האמבולנס (משם יוצאת האלונקה), בצד הדלת של המיון
        const sg = scene().getObjectByName('amb-sign'), st = scene().getObjectByName('amb-stretcher');
        const f = fwd(pv.heading), r = { x: Math.cos(pv.heading), z: Math.sin(pv.heading) };
        const L = ((V.spec(pv.type) || {}).len || 6) / 2;
        const rear = { x: pv.x - f.x * L, z: pv.z - f.z * L };
        const ref = sg ? sg.position : rear;
        const sd = (ref.x - rear.x) * r.x + (ref.z - rear.z) * r.z >= 0 ? -1 : 1; // הצד הנגדי לדלת — רואים את האלונקה הולכת אליה
        const s0 = st && st.visible ? st.position : rear;
        // מלמעלה ומהצד: האלונקה, החובשים, האמבולנס והשלט
        // מאחורי האלונקה (מצד הכביש), מביטים אל דלת המיון
        const dx = ref.x - s0.x, dz = ref.z - s0.z, dl = Math.hypot(dx, dz) || 1;
        at = { x: s0.x - (dx / dl) * 4 - f.x * 8, y: pv.y + 3.6, z: s0.z - (dz / dl) * 4 - f.z * 8 }; // מאחורי הגב של האמבולנס
        look = { x: (s0.x * 2 + ref.x) / 3, y: pv.y + 0.8, z: (s0.z * 2 + ref.z) / 3 };
      } else if (kind === 'load' && pv) {
        const st = scene().getObjectByName('amb-stretcher');
        const c0 = st && st.visible ? { x: st.position.x, z: st.position.z } : { x: pv.x, z: pv.z };
        const m = { x: (c0.x + pv.x) / 2, z: (c0.z + pv.z) / 2 };
        const h = Math.atan2(c0.x - pv.x, -(c0.z - pv.z));
        at = pick(m, h, 8, -4, pv.y + 2.6);
        look = { x: (c0.x * 2 + pv.x) / 3, y: pv.y + 0.9, z: (c0.z * 2 + pv.z) / 3 };
      } else if ((kind === 'hook' || kind === 'towing') && pv && car) {
        // הוו: בין הגב של הגרר לרכב
        const f = fwd(pv.heading), TL = (V.spec(pv.type) || {}).len || 6.8;
        const hk = { x: pv.x - f.x * (TL / 2 + 0.8), z: pv.z - f.z * (TL / 2 + 0.8) };
        at = kind === 'hook' ? pick(hk, pv.heading, 10, 0.5, pv.y + 2.0) : pick(hk, pv.heading, 9, -9, pv.y + 3.0);
        look = { x: hk.x, y: pv.y + 0.8, z: hk.z };
      } else if (kind && kind.at) { at = kind.at; look = kind.look; }
      if (!at) return false;
      for (const el of document.querySelectorAll('.phone-wrap')) el.style.visibility = 'hidden';
      P.cameraCut({ x: at.x, y: at.y, z: at.z, lx: look.x, ly: look.y, lz: look.z, duration: 30, then: 'back', fov: 50 });
      for (let i = 0; i < 4; i++) T().render();
      return true;
    },
    camOff() { A('player').cameraCut(null); for (const el of document.querySelectorAll('.phone-wrap')) el.style.visibility = ''; },
    phase, objective, cond, pitchOf, wp,
  };
  window.__jobs = H;
})();

// המצבים של בדיקת השמירה — רץ בתוך הדף (addScriptTag). window.__S.scenes[שם]() מעביר את המשחק למצב,
// __S.profile() — מה שהשחקן "הרוויח" (חייב לחזור זהה), __S.where() — איפה הוא עומד ובאיזה מצב, __S.steps(n) — צעדים.
(() => {
  const T = window.__TC3D;
  const A = (id) => T.api(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const steps = (n) => { for (let i = 0; i < n; i += 10) (T.stepOnly || T.step)(Math.min(10, n - i)); };
  // ממתינים לתנאי תוך כדי צעדים (כניסות לפנים נבנות באסינכרון)
  async function until(fn, ms = 60000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch { /* */ } steps(2); await wait(30); } return false; }
  const P = () => A('player'), V = () => A('vehicles'), W = () => A('world');
  function toCar(type = 'sedan', at = { x: 1860, z: 3347 }) {
    if (P().vehicle()) { const v = P().vehicle(); if (V().get(v).type === type) { P().teleport(at.x, at.z, 0); return v; } toFoot(); }
    const r = W().nearestRoad(at.x, at.z, 400) || at;
    P().teleport(r.x + 3, r.z, 0);
    const id = V().spawn(type, { x: r.x, z: r.z, heading: r.heading || 0 }, { driver: 'none' });
    steps(1); P().enter(id); steps(150);
    return P().vehicle();
  }
  function toFoot(at) {
    for (let i = 0; i < 40 && P().vehicle(); i++) { P().exit(); steps(20); }
    if (at) P().teleport(at.x, at.z, at.heading || 0);
    steps(2);
  }
  const poi = (id) => W().poi(id);
  const water = () => { const m = poi('marina'); for (let r = 40; r < 600; r += 20) for (let a = 0; a < 6.28; a += 0.3) { const x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (W().isWater(x, z) && W().heightAt(x, z) < -2.2 && [[25, 0], [-25, 0], [0, 25], [0, -25]].every(([i, k]) => W().heightAt(x + i, z + k) < -2)) return { x, z }; } return null; };
  function leave() {
    try { if (A('home').inside()) A('home').exit(); } catch { /* */ }
    for (const g of [() => A('city').terminal(), () => A('city').mall(), () => A('city').skytower(), () => A('growth').interior()]) { try { const o = g(); if (o && o.inside && o.inside()) o.exit(); } catch { /* */ } }
  }
  async function reached(id) { const M = A('missions'); if (!M.start(id, { force: true })) return null; steps(30); return M.active(); }

  const scenes = {
    foot() { toFoot(); const r = W().nearestRoad(2300, 2300, 400); P().teleport(r.x + 6, r.z + 6, 1); steps(20); return true; },
    drive() { toCar('sport', poi('city_hall')); T.input.hold('up'); steps(150); T.input.clear(); return true; },
    air() { const v = toCar('sedan', poi('city_hall')); V()._testPose(v, { dy: 25 }); steps(12); return true; },
    boat() { toFoot(); const w = water(); const id = V().spawn('motorboat', { x: w.x, z: w.z, heading: 1 }, { driver: 'none' }); steps(2); P().enter(id); steps(5); T.input.hold('up'); steps(120); T.input.clear(); return P().vehicle() === id; },
    carWater() { const v = toCar('sedan', poi('city_hall')); const w = water(); V().teleport(v, { x: w.x, z: w.z, heading: 0 }); steps(90); return true; },
    footWater() { toFoot(); const w = water(); P().teleport(w.x, w.z, 0); steps(30); return true; },
    flipped() { const v = toCar('sedan', poi('city_hall')); V()._testPose(v, { roll: 180 }); steps(40); return true; },
    wreck() { const v = toCar('sedan', poi('city_hall')); V()._testPose(v, { damage: 1.2 }); steps(20); return V().get(v).damage; },
    hole() { toFoot(); P().teleport(2300, 2300, 0); P()._testHole(8); steps(40); return true; },
    async home() { toFoot(); if (!A('home').enter()) return false; return until(() => A('home').inside()); },
    async garage() { toFoot(); const g = A('growth').interior(); const pl = g.places()[0]; g.enter(pl.id); return until(() => g.inside()); },
    async mall() { toFoot(); const m = A('city').mall(); m.enter(); return until(() => m.inside()); },
    async terminal() { toFoot(); const t = A('city').terminal(); t.enter(); return until(() => t.inside()); },
    async sky() { toFoot(); const s = A('city').skytower(); s.enter('deck'); return until(() => s.inside()); },
    async cable() { toFoot(); T.setTime(12); const c = A('city').cablecar(); const d = c.stations().top.door; P().teleport(d.x, d.z, d.heading); steps(5); for (let i = 0; i < 200 && !c.riding(); i++) { c.advance(1); c.board('top'); } steps(600); return c.state().mode; },
    chase() { toCar('sport', poi('city_hall')); A('police').setEnabled(true); A('police').setWanted(3, 'test'); T.input.hold('up'); steps(300); T.input.clear(); return A('police').wanted(); },
    bust() { toFoot(poi('city_square')); A('police').setEnabled(true); A('police').setWanted(2, 'test'); let n = 0; while (!T.state().police.releasing && n < 5400) { steps(10); n += 10; } return T.state().police.releasing; },
    call() { toFoot(poi('city_square')); A('ui').phoneMessage('zeev', 'בדיקה של שיחה', { app: 'call', ms: 60000, lineId: 'x1' }); steps(20); return T.state().ui.call; },
    async talk() { toFoot(); const N = A('npc'); const a = await reached('m01'); return a && a.type; },
    async mission() { const a = await reached('m05'); return a && a.id + ':' + a.index; },
    async missionMid() { const a = await reached('m05'); A('missions').advance && A('missions').advance(); steps(30); const b = A('missions').active(); return b && b.id + ':' + b.index; },
    async retry() { toCar('sedan', poi('city_hall')); await reached('m05'); steps(200); A('missions').fail('time'); steps(20); return T.state().missions.retry; },
    async taxi() { toCar('sedan', poi('city_hall')); const r = A('missions').startJob('taxi'); steps(60); return r && A('missions').active(); },
    async delivery() { toCar('sedan', poi('city_hall')); const r = A('missions').startJob('delivery'); steps(60); return r && A('missions').active(); },
    async tow() { toCar('sedan', poi('city_hall')); const r = A('missions').startJob('tow'); steps(60); return r && A('missions').active(); },
    async ambulance() { toCar('sedan', poi('city_hall')); const r = A('missions').startJob('ambulance'); steps(60); return r && A('missions').active(); },
    preview() { toCar('sedan', poi('garage_turbo')); return A('economy').previewUpgrade('engine'); },
    previewCar() { toFoot(poi('garage_turbo')); const c = A('economy').vehicleCatalog().find((v) => !v.owned); return A('economy').previewVehicle ? A('economy').previewVehicle(c.id) : 'אין'; },
    fade() { toFoot(poi('city_square')); A('ui').fade(true, 100); P().setControlEnabled(false); steps(10); return true; },
    paused() { toFoot(poi('city_square')); A('core').pause(); return true; },
  };

  function profile() {
    const E = A('economy'), M = A('missions'), H = A('home').info(), g = A('growth').info();
    const pr = M.progress();
    return {
      money: E.money(), up: E.upgrades(), cars: E.ownedVehicles().map((v) => v.id).sort(), biz: (E.businesses() || []).filter((b) => b.owned).map((b) => b.id).sort(),
      jobs: Object.fromEntries(Object.entries(T.state().economy.jobs).filter(([, v]) => v.xp).map(([k, v]) => [k, v.xp])), done: pr.done.slice().sort(), chapter: pr.chapter, flags: pr.flags,
      home: H ? [H.ext, H.int] : null, growth: A('growth').stage(), day: T.state().day,
    };
  }
  function where() {
    const s = T.state(), p = P().position(), v = P().vehicle(), vv = v && V().state(v);
    const g = W().raycastGround ? W().raycastGround(p.x, p.z) : W().heightAt(p.x, p.z);
    const ins = {};
    for (const [k, f] of Object.entries({ home: () => A('home').inside(), mall: () => A('city').mall().inside(), terminal: () => A('city').terminal().inside(), sky: () => A('city').skytower().inside(), garage: () => A('growth').interior().inside(), cable: () => A('city').cablecar().riding() })) { try { if (f()) ins[k] = 1; } catch { /* */ } }
    return {
      mode: P().mode(), type: vv ? vv.type : null, x: Math.round(p.x), z: Math.round(p.z), dy: Math.round((p.y - (W().isWater(p.x, p.z) ? Math.max(g, W().waterLevel() || 0) : g)) * 10) / 10, water: W().isWater(p.x, p.z) && W().heightAt(p.x, p.z) < -0.5,
      upY: vv ? Math.round((vv.upY ?? 1) * 100) / 100 : null, dmg: vv ? vv.damage : null, ctl: P().controlEnabled(), hidden: !!(P().hidden && P().hidden()), inside: Object.keys(ins), core: A('core').mode(),
      wanted: A('police').wanted(), releasing: s.police.releasing, act: s.missions.active ? s.missions.active.id + ':' + s.missions.active.index : null, retry: s.missions.retry, call: s.ui.call,
      faded: A('ui').faded ? A('ui').faded() : null, preview: s.economy.preview ? s.economy.preview.kind : null, cam: P().cameraMode(), tod: s.tod, choice: !!document.querySelector('.choice.on, .choice-box.on'),
      units: s.police.total, veh: s.vehicles.count,
    };
  }
  // מי שהמקשים מזיזים: ההולך של הבית כשבפנים, אחרת השחקן (או הרכב)
  function body() {
    const h = A('home'), w = h.inside() && h.walker ? h.walker() : null;
    const p = w || P().position();
    return { in: h.inside() ? 'home' : '', x: p.x, z: p.z };
  }
  window.__S = { body, A, T, steps, until, scenes, profile, where, leave, toCar, toFoot, water };
})();

// עזרים בתוך הדף ל-ch1_fail.mjs (נטען ב-page.evaluate): מצב, רישום הודעות, מיקום מול הכביש, מים, בניין, משטרה.
window.__q = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), C = T.api('city');
  const r1 = (n) => Math.round(n * 10) / 10;
  const tick = () => T.state().tick;
  // רישום: התראות (toast), הודעות/שיחות בטלפון, שורות קול, חלונות בחירה — עוטפים את ה-api של ui/audio
  const rec = window.__qrec || (window.__qrec = []);
  let n = rec.length ? rec[rec.length - 1].n : 0;
  const push = (o) => { o.n = ++n; o.t = tick(); rec.push(o); };
  const U = T.api('ui'), A = T.api('audio');
  if (!U.__wrapped) {
    U.__wrapped = true;
    const t0 = U.toast; U.toast = function (text) { push({ k: 'toast', text: String(text) }); return t0.apply(this, arguments); };
    const p0 = U.phoneMessage; U.phoneMessage = function (who, text, o) { push({ k: 'phone', who, text: String(text).slice(0, 90), id: o && o.lineId, app: o && o.app }); return p0.apply(this, arguments); };
    const c0 = U.choice; U.choice = function (id, q) { push({ k: 'choice', id, text: q }); return c0.apply(this, arguments); };
    const s0 = A.say; A.say = function (who, text, o) { push({ k: 'say', who, text: String(text).slice(0, 90), id: o && o.lineId }); return s0.apply(this, arguments); };
  }
  const key = () => { const a = M.active(); return a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none'; };
  function info() {
    const a = M.active(), vid = P.vehicle(), v = vid && V.get(vid), tm = vid && V.telemetry(vid), p = P.position();
    const ch = document.querySelector('.choice.on');
    const ms = T.state().missions;
    return {
      a: a ? `${a.id}:${a.stepId}${a.phase ? '/' + a.phase : ''}${a.need ? ' need=' + a.need : ''}${a.intro ? ' (intro)' : ''} "${a.objective}"` : null,
      tl: a && a.timeLeft != null ? a.timeLeft : undefined,
      vid, type: v ? v.type : null, dmg: v ? r1(v.damage * 100) : null, wet: tm ? !!tm.inWater : null,
      pos: v ? [Math.round(v.x), r1(v.y), Math.round(v.z)] : [Math.round(p.x), r1(p.y), Math.round(p.z)],
      kmh: Math.round(v ? Math.abs(v.speed) * 3.6 : p.kmh || 0), mode: P.mode(),
      choice: ch ? ch.innerText.replace(/\s+/g, ' ').slice(0, 90) : null, retry: ms.retry,
      wanted: (T.state().police || {}).wanted,
    };
  }
  // צעד לנהיגה: n צעדים, ומצב הרכב
  function drv(k) {
    if (k) T.step(k);
    const vid = P.vehicle(), v = vid && V.get(vid), p = P.position();
    return { vid, x: v ? v.x : p.x, z: v ? v.z : p.z, h: v ? v.heading : p.heading, spd: v ? v.speed : 0, dmg: v ? v.damage : 0, key: key() };
  }
  const evs = (since, re) => T.events(400).filter((e) => e.seq > (since || 0) && (!re || new RegExp(re).test(e.type))).map((e) => ({ seq: e.seq, type: e.type, p: e.payload }));
  const lastSeq = () => (T.events(1)[0] || { seq: 0 }).seq;
  // מיקום מול הכביש הקרוב (city.roadGraph): d — מקו האמצע, half — חצי רוחב, align — זווית לכביש,
  // lat — הצד ביחס לכיוון הרכב (+ = ימין = הנתיב הנכון), onRoad — על האספלט
  function roadAt(x, z, hv) {
    const g = C.roadGraph && C.roadGraph();
    if (!g) return null;
    let best = null, bd = 1e9;
    for (const e of g.edges) {
      const pts = e.pts;
      if (!pts) continue;
      for (let i = 1; i < pts.length; i++) {
        const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
        if ((Math.abs(ax - x) > 300 && Math.abs(bx - x) > 300) || (Math.abs(az - z) > 300 && Math.abs(bz - z) > 300)) continue;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < bd) {
          bd = d;
          const cls = g.classes[e.cls] || {};
          const he = Math.atan2(dx, -dz);
          let align = null, lat = null;
          if (hv != null) {
            let a = hv - he; a = Math.atan2(Math.sin(a), Math.cos(a));
            align = Math.round(Math.abs(a) * 57.3);
            lat = r1((x - px) * Math.cos(hv) + (z - pz) * Math.sin(hv));
          }
          best = { d: r1(d), half: (cls.width || 10) / 2, cls: e.cls, name: e.name || '', bridge: !!e.bridge, align, lat, onRoad: d <= (cls.width || 10) / 2 - 0.3 };
        }
      }
    }
    return best;
  }
  function pose() {
    const vid = P.vehicle(), v = vid && V.get(vid), p = P.position();
    const x = v ? v.x : p.x, z = v ? v.z : p.z, h = v ? v.heading : p.heading, y = v ? v.y : p.y;
    const hr = C.heightOnRoad ? C.heightOnRoad(x, z) : null;
    return { vid, type: v ? v.type : null, x: Math.round(x), z: Math.round(z), y: r1(y), roadY: hr != null ? r1(hr) : null, h: r1(h), dmg: v ? r1(v.damage * 100) : null, water: !!W.isWater(x, z), road: roadAt(x, z, h), mode: P.mode() };
  }
  // המצלמה: בתוך קופסת בניין? כמה רחוקה מהרכב?
  function cam() {
    const c = T.api('render').camera && T.api('render').camera();
    if (!c) return null;
    const x = c.position.x, y = c.position.y, z = c.position.z;
    const bs = (C.collidersNear(x, z, 30) || []).filter((b) => !b.rail && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && (b.maxY == null || y < b.maxY));
    const vid = P.vehicle(), v = vid && V.get(vid);
    return { x: r1(x), y: r1(y), z: r1(z), inside: bs.length, toCar: v ? r1(Math.hypot(x - v.x, z - v.z)) : null };
  }
  // מים: נקודה ~35 מ' לפני שפת המים (על יבשה), בכיוון המים
  function waterRun(near) {
    const vid = P.vehicle(), v = vid && V.get(vid);
    const c = near || (v ? { x: v.x, z: v.z } : P.position());
    for (let d = 10; d < 900; d += 5) {
      for (let i = 0; i < 48; i++) {
        const h = (i / 48) * Math.PI * 2, x = c.x + Math.sin(h) * d, z = c.z - Math.cos(h) * d;
        if (!W.isWater(x, z) || !W.isWater(x + Math.sin(h) * 20, z - Math.cos(h) * 20)) continue;
        const fx = x - Math.sin(h) * 35, fz = z + Math.cos(h) * 35;
        if (W.isWater(fx, fz)) continue;
        // בלי בניין בדרך
        return { from: { x: fx, z: fz, heading: h }, water: [Math.round(x), Math.round(z)] };
      }
    }
    return null;
  }
  // בניין גדול קרוב (לריסוק)
  function bigBox() {
    const vid = P.vehicle(), v = vid && V.get(vid);
    for (const c of [v ? { x: v.x, z: v.z } : P.position(), { x: 1869, z: 3330 }]) {
      const bs = (C.collidersNear(c.x, c.z, 150) || []).filter((b) => b.maxX - b.minX > 12 && b.maxZ - b.minZ > 12 && !b.rail);
      for (const b of bs) {
        const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, hx = (b.maxX - b.minX) / 2, hz = (b.maxZ - b.minZ) / 2;
        // 30 מ' מכל צד — לא במים
        const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]].every(([dx, dz]) => !W.isWater(cx + dx * (hx + 30), cz + dz * (hz + 30)));
        if (sides) return { cx, cz, hx, hz };
      }
    }
    return null;
  }
  // הרכב הנגרר (vehicle:towed האחרון של הרכב של השחקן)
  function towed() {
    const vid = P.vehicle();
    const e = T.events(400).filter((x) => x.type === 'vehicle:towed' && x.payload.by === vid).pop();
    return e ? { vid: e.payload.vid, by: vid } : null;
  }
  // כוכב: כמו פגיעה בניידת (hitPolice) — קיצור לכוכבים; המעצר עצמו אמיתי (עומדים, הניידות מגיעות)
  // (addHeat לבד — הכוכב דועך לפני שהניידות מגיעות; לכן: כוכב שהמשטרה "רואה", ונעמדים ליד ניידת)
  function getBusted() {
    const Pol = T.api('police');
    const vid = P.vehicle(), me = vid && V.get(vid);
    const cops = V.list().filter((v) => /police/.test(v.type) && v.id !== vid).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
    let near = null;
    if (cops[0] && me) {
      const c = cops[0];
      near = { id: c.id, d: Math.round(Math.hypot(c.x - me.x, c.z - me.z)) };
      // 12 מ' מאחורי הניידת, באותו כיוון
      V.teleport(vid, { x: c.x - Math.sin(c.heading) * 12, z: c.z + Math.cos(c.heading) * 12, heading: c.heading });
      T.step(10);
    }
    Pol.setWanted(1, 'qa');
    T.step(10);
    return { wanted: Pol.wanted(), enabled: T.state().police.enabled, cops: cops.length, near };
  }
  function bustTick() { T.step(120); const s = T.state().police; return { wanted: s.wanted, units: s.total, bust: s.bust }; }
  // עומדים במקום עד שהמשטרה עוצרת (צעדים קטנים — כדי להגיב מיד, בזמן המסך הכהה)
  function untilBusted(max = 60 * 120) {
    const s0 = lastSeq();
    let again = 0;
    for (let k = 0; k < max; k += 6) {
      T.step(6);
      const e = evs(s0, 'police:busted')[0];
      if (e) return { ticks: k, e: e.p, releasing: T.state().police.releasing, again };
      if (k && k % (60 * 15) === 0) { again++; getBusted(); }
    }
    const s = T.state().police;
    return { ticks: max, e: null, wanted: s.wanted, units: s.total };
  }
  // הרכבים "של השחקן" (לא תנועה, לא משטרה)
  function myCars() { return V.list().filter((v) => v.driver !== 'ai' && !/police/.test(v.type)).map((v) => v.id + ':' + v.type); }
  return { info, drv, key, evs, lastSeq, roadAt, pose, cam, waterRun, bigBox, towed, getBusted, bustTick, untilBusted, myCars, rec, T, M, P, V, W, C };
})();
true;

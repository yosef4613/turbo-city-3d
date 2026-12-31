// "שחקן אנושי" בתוך הדף — tests/missions/human/. לוחץ על מקשים אמיתיים (KeyboardEvent עם e.code, דרך core/input.js ו-?keys),
// מכוון את המצלמה בגרירת עכבר, נוהג עם עקיפת מכשולים, הולך ברגל ומשיט סירה. בלי טלפורט ובלי trigger.
// כל פונקציה רצה עד ~maxTicks צעדים ומחזירה למה עצרה; ה-Node (human.mjs) מחליט מה הלאה.
window.__mkH = (net) => {
  const T0 = window.__TC3D; let ticks0 = window.__H0 || 0;
  // צעדים בלי ציור (input.tap של testapi: צעד אחד בלי פריים) ופריים אחד כל 12 צעדים — פי כמה מהר יותר ב-SwiftShader
  let sinceFrame = 0;
  // יומן אירועים שלא מאבד כלום: bus.history שומר רק 300 אירועים, וקטע נהיגה של 20 שנ׳ מוחק שורות (→ "רגעים מתים" שלא היו). דוגמים כל 20 צעדים, עם הזמן המדויק
  const KEEP = /^(mission|audio:voice-start|ui:(phone|toast|choice)|vehicle:(collision|destroyed|landed)|police|player:(enter|exit|bust|death|wasted|rescue)|job|story|activity|economy|money|npc|growth|taxi:|photo:|delivery:|fishing:prize)/;
  let evSeq = (T0.events(1)[0] || { seq: 0 }).seq, evBuf = [], evT = 0;
  const sweep = () => { evT = ticks0; for (const e of T0.events(300)) if (e.seq > evSeq) { evSeq = e.seq; if (KEEP.test(e.type)) { let p = null; try { p = JSON.parse(JSON.stringify(e.payload || {})); } catch { /* */ } evBuf.push({ t: ticks0, seq: e.seq, type: e.type, p }); } } };
  const takeEvents = () => { sweep(); const r = evBuf; evBuf = []; return r; };
  const simStep = (n) => { for (let k = 0; k < n; k++) { if (ticks0 - evT >= 20) sweep(); ticks0++; if (++sinceFrame >= 12) { sinceFrame = 0; T0.stepOnly(1); } else T0.input.tap('_none'); } };
  const T = Object.create(T0, { stepOnly: { value: (n = 1) => { if (ticks0 - evT >= 20) sweep(); ticks0 += n; T0.stepOnly(n); } }, step: { value: (n = 1) => { if (ticks0 - evT >= 20) sweep(); ticks0 += n; T0.stepOnly(n); } } });
  const M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), R = T.api('render'), W = T.api('world');
  const CODES = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft', use: 'KeyE', action: 'KeyF', mission: 'KeyG', phone: 'KeyP', map: 'KeyM', radio: 'KeyR', camera: 'KeyC', pause: 'Escape', horn: 'KeyH', enter: 'Enter' };
  const codeOf = (k) => CODES[k] || k;
  const held = new Set();
  const fire = (type, code) => (document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body).dispatchEvent(new KeyboardEvent(type, { code, key: code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true }));
  const hold = (k) => { const c = codeOf(k); if (!held.has(c)) { held.add(c); fire('keydown', c); } };
  const release = (k) => { const c = codeOf(k); if (held.has(c)) { held.delete(c); fire('keyup', c); } };
  const set = (k, on) => (on ? hold(k) : release(k));
  const off = () => { for (const c of [...held]) release(c); };
  const tap = (k, ticks = 6) => { hold(k); T.stepOnly(ticks); release(k); T.stepOnly(2); if (/^Digit/.test(k) && T.state().ui.digitPicks) tap('KeyF', ticks); }; // במסך עם מחירים מספר רק בוחר, ו-F קונה
  const mouse = (dx, dy) => { const o = { bubbles: true, movementX: dx, movementY: dy, buttons: 1 }; document.body.dispatchEvent(new MouseEvent('mousemove', o)); };
  const mouseHold = (on) => document.body.dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { bubbles: true, buttons: on ? 1 : 0 }));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hd = (dx, dz) => Math.atan2(dx, -dz);
  // הציור עצמו כבוי בין הצילומים (רק ה-GPU; כל הלוגיקה והמצלמה רצות) — draw(true) לפני צילום
  const G = R.renderer && R.renderer(); const realRender = G && G.render;
  const draw = (on) => { if (!G) return; if (on) { if (Object.hasOwn(G, '__off')) { G.render = realRender; delete G.__off; } } else { G.__off = true; G.render = () => {}; } };
  draw(false);
  const camYaw = () => { const c = R.camera(); c.updateMatrixWorld(); const e = c.matrixWorld.elements; return hd(-e[8], -e[10]); };
  const wanted = () => { try { return T.api('police').wanted() || 0; } catch { return 0; } };
  const key = () => { const a = M.active(); return a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none'; };
  const tkey = () => { const a = M.active(); const t = a && a.target; return t ? Math.round(t.x / 12) + ',' + Math.round(t.z / 12) : ''; };
  const others = (vid) => (V.list() || []).filter((o) => o.id !== vid);

  // נהיגה (רכב או סירה) לאורך pts. o: {speed, stopShort, race, chase, max, until:'key'|'none', targetMoves}
  function drive(pts, o = {}) {
    const vid = P.vehicle();
    if (!vid) return { why: 'novehicle' };
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1], k0 = key(), t0 = tkey(), boat = !!o.boat;
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const L = lens[j] - lens[j - 1] || 1e-6, t = (d - lens[j - 1]) / L; return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, revSide = 0, revs = 0, maxK = 0, lat = 0, dodges = 0, prevSpd = 0, hits = 0, lastS = 0, noProg = 0, waitT = 0, rescues = 0, swerve = 0;
    const N = 4, trail = [], dmg0 = (V.get(vid) || {}).damage || 0;
    const ret = (why) => { off(); const v = V.get(vid) || {}; return { why, ticks, s: Math.round(s), total: Math.round(total), maxK, revs, rescues, dodges, hits, dmg0, dmg: v.damage || 0, x: Math.round(v.x), z: Math.round(v.z), trail: trail.slice(-8) }; };
    while (ticks < (o.max || 1800)) {
      const v = V.get(vid);
      if (!v || P.vehicle() !== vid) return ret('novehicle');
      let best = 1e18, bs = s;
      for (let j = Math.max(1, i - 1); j < Math.min(pts.length, i + 12); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.z - az) * dz) / L2));
        const d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2;
        if (d < best - 0.5) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
      }
      s = Math.max(s, bs);
      const spd = Math.abs(v.speed || 0), left = total - s;
      const look = (boat ? 12 : 7) + spd * (boat ? 1.1 : 0.55);
      const tp = at(s + look), tp2 = at(s + look + 4);
      const ph = hd(tp2[0] - tp[0] || 1e-6, tp2[1] - tp[1]);
      // מכשולים: רכבים קדימה
      let wantLat = 0, vcap = 99;
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = -fz, rz = fx;
      const reach = 9 + spd * 1.5, width = boat ? 4 : 2.3;
      let blockL = false, blockR = false, block = null;
      if (left > 8 || o.race) for (const q of others(vid)) {
        const ddx = q.x - v.x, ddz = q.z - v.z;
        if (Math.abs(ddx) + Math.abs(ddz) > reach * 1.5) continue;
        if (o.chaseVid && q.id === o.chaseVid) continue;
        const f = ddx * fx + ddz * fz, l = ddx * rx + ddz * rz;
        if (f < 1 || f > reach) continue;
        const along = (q.speed || 0) * Math.cos(q.heading - v.heading);
        if (Math.abs(l) < width && (!block || f < block.f)) block = { f, l, along };
        else if (l >= width && l < 4.4 && f < reach) blockR = true;
        else if (l <= -width && l > -4.4 && f < reach) blockL = true;
      }
      if (block) {
        dodges++;
        const slowCar = block.along < spd * 0.6 || o.race;
        if (slowCar && !(blockL && blockR)) wantLat = block.l > 0 ? (blockL ? 3.4 : -3.4) : (blockR ? -3.4 : 3.4);
        const room = Math.max(0, block.f - 7);
        vcap = Math.max(slowCar && wantLat && Math.abs(lat) > 1.5 ? 7 : 0, Math.max(0, block.along) + Math.sqrt(2 * 5 * room));
      }
      lat += Math.max(-0.35, Math.min(0.35, wantLat - lat));
      const gx = tp[0] + Math.cos(ph) * lat, gz = tp[1] + Math.sin(ph) * lat;
      const err = wrap(hd(gx - v.x, gz - v.z) - v.heading);
      const a2 = at(s + look + 22 + spd), h2 = hd(a2[0] - tp[0] || 1e-6, a2[1] - tp[1]);
      const curv = left > look + 25 ? Math.abs(wrap(h2 - v.heading)) : Math.abs(err);
      let atEnd = false, vmax = (o.speed || 19) * (curv > 1.2 ? 0.32 : curv > 0.7 ? 0.45 : curv > 0.35 ? 0.7 : 1);
      if (!o.race) {
        vmax = Math.min(vmax, 2 + Math.sqrt(Math.max(0, left - (o.stopShort || 4)) * 2 * (boat ? 2 : 4.5)));
        const e = pts[pts.length - 1], endD = Math.hypot(e[0] - v.x, e[1] - v.z);
        if (left < (o.stopShort || 4) + 0.5 || endD < (o.stopShort || 4)) { vmax = 0; atEnd = true; }
      }
      vmax = Math.min(vmax, vcap);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (prevSpd - spd > 4) hits++;
      prevSpd = spd;
      if (ticks % 300 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round((v.damage || 0) * 100)]);
      if (s - lastS > 3) { lastS = s; noProg = 0; } else noProg += N;
      if (spd < 0.7 && vmax <= 0 && !atEnd) waitT += N; else if (spd > 2) waitT = 0;
      if (waitT > 200) { waitT = 0; stuck = 200; }
      if (spd < 0.7 && vmax > 0 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if ((stuck > 130 || (noProg > 900 && vmax > 0)) && !rev) { rev = 100 + revs * 25; revSide = revs % 2 ? -1 : 1; stuck = 0; noProg = 0; revs++; if (revs > 6) return ret('stuck'); }
      // "הרכב תקוע · R — להחזיר את הרכב לכביש": עושים מה שכתוב, ואז עוקפים מהצד השני
      if (ticks % 60 < N) { const e = document.querySelector('.tcr-hint.on'); if (e) { off(); T.stepOnly(10); tap('radio'); T.stepOnly(60); ticks += 78; rescues++; rev = 0; stuck = 0; swerve = 240; continue; } }
      if (swerve > 0) { swerve -= N; lat = rescues % 2 ? -3.5 : 3.5; }
      if (rev > 0) {
        rev -= N; hold('down'); release('up'); release('boost');
        const e2 = err > 0 ? 1 : -1; set('left', e2 * (revs > 2 ? revSide : 1) > 0); set('right', e2 * (revs > 2 ? revSide : 1) < 0);
      } else {
        set('up', spd < vmax); set('down', vmax === 0 ? v.speed > 0.4 : spd > vmax + 1.5);
        set('left', err < -0.05); set('right', err > 0.05);
        set('boost', !!o.boost && Math.abs(err) < 0.15 && curv < 0.3);
      }
      simStep(N); ticks += N;
      if (o.until !== 'none') { if (key() !== k0) return ret('step'); if (tkey() !== t0 && !o.chase) return ret('target'); }
      if (o.chase && ticks > (o.chaseTicks || 90)) return ret('retarget');
      if (atEnd && spd < 0.6) return ret('end');
      if (o.stopOn && window.__stopOn && window.__stopOn()) return ret('stopOn');
    }
    return ret('timeout');
  }

  // קירות של בית השחקן (לא בקופסאות של city) — Node שולח אותם לפי הרמה: [[x0,z0,x1,z1],…]
  let extra = [];
  const setBlocks = (l) => { extra = l || []; };
  // הליכה בתוך הבית: מסלול ברשת 0.2 מ' לפי home.walker().free, ומקשים בלבד (A/D לסיבוב, W קדימה)
  function indoor(tx, tz, o = {}) {
    const Hm = T.api('home'), k0 = key(); let ticks = 0, still = 0, last = null;
    const ret = (why) => { off(); const w = Hm.walker(); return { why, ticks, d: w ? Math.round(Math.hypot(tx - w.x, tz - w.z) * 100) / 100 : null }; };
    let path = null, i = 0, ends = 0;
    while (ticks < (o.max || 1800)) {
      const w = Hm.walker(); if (!w) return ret('out');
      if (w.climbing) { off(); T.step(6); ticks += 6; path = null; continue; }
      const d = Math.hypot(tx - w.x, tz - w.z); if (d < (o.near || 0.5)) return ret('there');
      if (!path || i >= path.length) {
        const G = 0.2, R0 = 90, N = R0 * 2 + 1, prev = new Int32Array(N * N).fill(-1), seen = new Uint8Array(N * N), q = [R0 * N + R0]; seen[q[0]] = 1; let best = q[0], bd = d;
        for (let h = 0; h < q.length; h++) {
          const c = q[h], ci = c % N, cj = (c / N) | 0, x = w.x + (ci - R0) * G, z = w.z + (cj - R0) * G, dd = Math.hypot(tx - x, tz - z);
          if (dd < bd - 1e-6) { bd = dd; best = c; } if (dd < 0.15) break;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const ni = ci + a, nj = cj + b; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
            const n = nj * N + ni; if (seen[n] || !w.free(x + a * G, z + b * G)) continue;
            if (a && b && (!w.free(x + a * G, z) || !w.free(x, z + b * G))) continue;
            seen[n] = 1; prev[n] = c; q.push(n);
          }
        }
        path = []; for (let c = best; c !== -1 && c !== R0 * N + R0; c = prev[c]) path.push([w.x + (c % N - R0) * G, w.z + (((c / N) | 0) - R0) * G]); path.reverse(); i = 0;
        if (!path.length && d >= 1.3 && ends < 4) { // נקודה צרה (ראש המדרגות): לוחצים קדימה לכל כיוון עד שזזים, כמו שחקן
          const p0 = [w.x, w.z], a0 = [-Math.PI / 2, Math.PI / 2, 0, Math.PI][ends++];
          for (let k = 0; k < 60; k++) { const e = wrap(a0 - Hm.walker().yaw); set('right', e > 0.1); set('left', e < -0.1); set('up', Math.abs(e) < 0.2); T.step(2); ticks += 2; const q2 = Hm.walker(); if (Math.hypot(q2.x - p0[0], q2.z - p0[1]) > 1) break; }
          off(); path = null; continue;
        }
        if (!path.length) return ret(d < 1.3 ? 'there' : 'blocked');
      }
      while (i < path.length - 1 && Math.hypot(path[i][0] - w.x, path[i][1] - w.z) < 0.28) i++;
      const g = path[i]; if (i >= path.length - 1 && Math.hypot(g[0] - w.x, g[1] - w.z) < 0.25) { i = path.length; if (d < 1.3) return ret('there'); if (++ends > 3) return ret('blocked'); ticks += 1; continue; }
      const e = wrap(hd(g[0] - w.x, g[1] - w.z) - w.yaw);
      set('right', e > 0.12); set('left', e < -0.12); set('up', Math.abs(e) < 0.5);
      T.step(2); ticks += 2;
      const p = Hm.walker(); if (p && last && Math.hypot(p.x - last[0], p.z - last[1]) < 0.02 && Math.abs(e) < 0.5) { still += 2; if (still > 60) { path = null; still = 0; } } else still = 0; if (p) last = [p.x, p.z];
      if (key() !== k0 && o.until !== 'none') return ret('step');
    }
    return ret('timeout');
  }

  // בתוך מבנה של rooms (תחנת הרדיו, בית החולים, מגה־מוטורס…): הולכים במקשים אל הנקודה שהחץ שעל המסך מראה (missions.guide().point)
  const RMS = () => { try { return T.api('city').rooms(); } catch { return null; } };
  const roomState = () => { const RM = RMS(); if (!RM) return null; const s = RM.state(); if (s === 'out') return null; const p = s === 'in' ? RM.pos() : null, m = RM.menu(); return { s, id: RM.building(), p, menu: m, near: RM.near(), locked: !!(RM.R() && RM.R().locked), goal: (() => { const g = M.guide && M.guide(); return g && g.point ? g.point : null; })() }; };
  // אמצע הגובה של הגרם: היעד מעליו — עולים עד הסוף, מתחתיו — יורדים עד הסוף (לא לפי הגובה הנוכחי, שגרם להתנדנד בראש המדרגות, m26)
  const midY = (R, st, y) => { const S = R.plan.storeys.find((Z) => (Z.stairs || []).includes(st)); return S && st.rise ? S.y + st.rise / 2 : y + 0.02; };
  function roomWalk(o = {}) {
    const RM = RMS(), R = RM && RM.R(); let ticks = 0, path = null, i = 0, plan = 0, still = 0, last = null; const k0 = key(), s0 = RM.pos();
    const ret = (why, d) => { off(); return { why, ticks, d: d == null ? null : Math.round(d * 10) / 10 }; };
    if (!R || !s0) return ret('out'); if (s0.seated) { tap('up', 20); }
    while (ticks < (o.max || 1500)) {
      const p = RM.state() === 'in' && RM.pos(); if (!p) return ret('out');
      if (key() !== k0) return ret('step'); if (RM.menu()) return ret('menu');
      if (R.locked) { off(); T.step(6); ticks += 6; path = null; continue; }
      const w = RM.where(), g = M.guide && M.guide(), q = o.to || (g && g.point ? { x: g.point.x - (w.x - p.x), z: g.point.z - (w.z - p.z), label: g.point.label } : null);
      if (!q) return ret('noguide');
      const d = Math.hypot(q.x - p.x, q.z - p.z), stairs = /המדרגות/.test(q.label || '');
      if (stairs && d < 0.9) { // עולים או יורדים: ישר לאורך הגרם עד שהקומה מתחלפת
        const up = /למעלה/.test(q.label), low = up ? p.storey : p.storey - 1; let c = null; for (const st of (R.plan.storeys[low] || {}).stairs || []) { const cx = (st.r[0] + st.r[2]) / 2, cz = (st.r[1] + st.r[3]) / 2; if (!c || Math.hypot(cx - p.x, cz - p.z) < c.d) c = { cx, cz, d: Math.hypot(cx - p.x, cz - p.z) }; }
        const a = hd(c.cx - q.x, c.cz - q.z), si = p.storey; let n = 0, extra = 40;
        while (n < 900 && extra > 0) { const z = RM.pos(); if (!z) break; const e = wrap(a - z.yaw); set('right', e > 0.06); set('left', e < -0.06); set('up', Math.abs(e) < 0.4); T.step(2); n += 2; if (z.storey !== si) extra -= 2; }
        off(); ticks += n; path = null; if (RM.pos() && RM.pos().storey === si) return ret('stairs', d); continue;
      }
      // באמצע גרם מדרגות: ממשיכים לאורכו, למעלה או למטה
      if (R.st.onStair) {
        const q0 = R.st.onStair, dir = q0.dir || (q0.q && q0.q.dir) || 'n', gy = g && g.point ? g.point.y - (w.y - p.y) : p.y, up = /למעלה/.test((q && q.label) || '') || (!/למטה/.test((q && q.label) || '') && gy > midY(R, q0, p.y)), v = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir], a = hd(up ? v[0] : -v[0], up ? v[1] : -v[1]), e = wrap(a - p.yaw);
        set('right', e > 0.06); set('left', e < -0.06); set('up', Math.abs(e) < 0.3); T.step(2); ticks += 2; path = null; continue;
      }
      if (d < (o.near || 0.7)) return ret('there', d);
      if (!path || plan <= 0 || i >= path.length) { path = (!o.straight && RM.path(q.x, q.z)) || [[p.x, p.z], [q.x, q.z]]; i = 1; plan = 240; }
      while (i < path.length - 1 && Math.hypot(path[i][0] - p.x, path[i][1] - p.z) < 0.35) i++;
      const e = wrap(hd(path[i][0] - p.x, path[i][1] - p.z) - p.yaw); set('right', e > 0.1); set('left', e < -0.1); set('up', Math.abs(e) < 0.45); T.step(2); ticks += 2; plan -= 2;
      if (last && Math.hypot(p.x - last[0], p.z - last[1]) < 0.01 && Math.abs(e) < 0.45) { if ((still += 2) > 90) return ret('stuck', d); } else still = 0; last = [p.x, p.z];
    }
    return ret('timeout');
  }

  // בתוך הבית: פונים לכיוון (dx, dz) והולכים ישר — חציית הסף בדלת
  function indoorPush(dx, dz, n = 90) {
    const Hm = T.api('home');
    for (let k = 0; k < n; k += 2) { const w = Hm.walker(); if (!w) break; const e = wrap(hd(dx, dz) - w.yaw); set('right', e > 0.12); set('left', e < -0.12); set('up', Math.abs(e) < 0.4); T.step(2); }
    off();
  }

  // בתוך חדר (city/rooms): הולכים אל נקודה בעולם במקשים בלבד (A/D לסיבוב, W קדימה), לפי המסלול שהעין רואה. גם מחוץ לחדר: enterRoom
    function roomTo(tx, tz, o = {}) {
    const R = RMS(), k0 = key(); let ticks = 0, path = null, i = 0, still = 0, lx = 0, lz = 0;
    const ret = (why) => { off(); const w = R && R.where(); return { why, ticks, d: w ? Math.round(Math.hypot(tx - w.x, tz - w.z) * 100) / 100 : null }; };
    while (ticks < (o.max || 1500)) {
      const w = R && R.where(), q = w && R.pos(); if (!w) return ret('out');
      const ox = w.x - q.x, oz = w.z - q.z;
      if (Math.hypot(tx - w.x, tz - w.z) < (o.near || 0.5)) return ret('there');
      if (!path) { const l = R.path(tx - ox, tz - oz); path = (l || []).map((a) => (Array.isArray(a) ? a : [a.x, a.z])).filter((a) => Number.isFinite(a[0])); path.push([tx - ox, tz - oz]); i = 0; }
      while (i < path.length - 1 && Math.hypot(path[i][0] - q.x, path[i][1] - q.z) < 0.35) i++;
      const g = path[i], e = wrap(hd(g[0] - q.x, g[1] - q.z) - w.heading);
      set('right', e > 0.12); set('left', e < -0.12); set('up', Math.abs(e) < 0.5);
      T.step(2); ticks += 2;
      if (Math.abs(e) < 0.5 && Math.hypot(q.x - lx, q.z - lz) < 0.01) { still += 2; if (still > 80) return ret('blocked'); } else still = 0;
      lx = q.x; lz = q.z;
      if (key() !== k0) return ret('step');
    }
    return ret('timeout');
  }
  // עומדים ליד דלת של מבנה: פונים אליה והולכים ישר דרך הסף, בלי כפתור
  function enterRoom(max = 240) {
    const R = RMS(), p = P.position(); if (!R || R.state() !== 'out') return R && R.inside();
    const d = R.doors().map((q) => ({ ...q, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d)[0]; if (!d || d.d > 6) return false;
    const c = R.places().find((q) => q.id === d.building), n = R.door(d.building, d.door) || {}, tx = Number.isFinite(n.nx) ? d.x - n.nx * 2 : d.x + (c.x - d.x) * 0.3, tz = Number.isFinite(n.nz) ? d.z - n.nz * 2 : d.z + (c.z - d.z) * 0.3;
    for (let k = 0; k < max && R.state() === 'out'; k += 4) { look(tx, tz, 8); hold('up'); T.step(4); }
    off(); for (let k = 0; k < 120 && !R.inside(); k += 6) T.step(6);
    return R.inside();
  }

  const inRoom = () => { const R = RMS(); return !!(R && R.building && R.building() && R.where()); };
  // מסלול ברגל: A* ברשת 1 מ' סביב השחקן, לפי הקופסאות של הבניינים, הרכבים והמים (מה שעין אנושית רואה)
  function footPath(tx, tz) {
    const p = P.position(), C = T.api('city'), R0 = 70;
    const dd = Math.hypot(tx - p.x, tz - p.z);
    const gx = dd > R0 - 8 ? p.x + (tx - p.x) / dd * (R0 - 8) : tx, gz = dd > R0 - 8 ? p.z + (tz - p.z) / dd * (R0 - 8) : tz;
    const N = R0 * 2 + 1, ox = p.x - R0, oz = p.z - R0, blk = new Uint8Array(N * N);
    const mark = (x, z) => { const i = Math.round(x - ox), j = Math.round(z - oz); if (i >= 0 && j >= 0 && i < N && j < N) blk[j * N + i] = 1; };
    const y = p.y || 0;
    for (const b of C.collidersNear(p.x, p.z, R0) || []) { const g = W.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2); if (Number.isFinite(g) && g + (b.h || 8) < y - 0.1) continue; for (let x = Math.max(ox, b.minX - 0.6); x <= Math.min(ox + N, b.maxX + 0.6); x += 0.5) for (let z = Math.max(oz, b.minZ - 0.6); z <= Math.min(oz + N, b.maxZ + 0.6); z += 0.5) mark(x, z); }
    for (const b of extra) for (let x = Math.max(ox, b[0] - 0.45); x <= Math.min(ox + N, b[2] + 0.45); x += 0.5) for (let z = Math.max(oz, b[1] - 0.45); z <= Math.min(oz + N, b[3] + 0.45); z += 0.5) mark(x, z);
    for (const v of V.list() || []) { if (Math.abs(v.x - p.x) > R0 || Math.abs(v.z - p.z) > R0 || Math.abs(v.speed || 0) > 2) continue; const sp = V.spec(v.type) || { len: 4.6, w: 1.9 }, sn = Math.sin(v.heading), cs = Math.cos(v.heading); for (let a = -sp.w / 2 - 0.55; a <= sp.w / 2 + 0.56; a += 0.4) for (let l = -sp.len / 2 - 0.55; l <= sp.len / 2 + 0.56; l += 0.4) mark(v.x + cs * a + sn * l, v.z + sn * a - cs * l); }
    const water = (i, j) => { const x = ox + i, z = oz + j; return W.isWater(x, z) && !(W.deckAt && W.deckAt(x, z) != null) && W.heightAt(x, z) < -0.4; };
    const s0 = R0 * N + R0, ti = Math.round(gx - ox), tj = Math.round(gz - oz), g = new Float32Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1), open = [[0, s0]]; g[s0] = 0;
    let best = s0, bh = 1e9; const seen = new Uint8Array(N * N);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) blk[(R0 + dj) * N + R0 + di] = 0; // לא כלואים בתא של עצמנו
    while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (seen[c]) continue; seen[c] = 1;
      const ci = c % N, cj = (c / N) | 0, h = Math.hypot(ci - ti, cj - tj); if (h < bh) { bh = h; best = c; } if (h < 1) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const q = j * N + i; if (blk[q] || seen[q] || water(i, j)) continue; if (di && dj && (blk[cj * N + i] || blk[j * N + ci])) continue; const ng = g[c] + (di && dj ? 1.414 : 1); if (ng < g[q]) { g[q] = ng; prev[q] = c; open.push([ng + Math.hypot(i - ti, j - tj), q]); } }
    }
    const out = []; for (let c = best; c !== -1 && c !== s0; c = prev[c]) out.push([ox + c % N, oz + ((c / N) | 0)]);
    out.reverse(); if (bh < 1.5 && dd <= R0 - 8) out.push([tx, tz]);
    return { path: out, reach: bh < 2, partial: dd > R0 - 8 };
  }
  // הליכה/ריצה אל נקודה: מכוונים את המצלמה בעכבר ולוחצים W, לאורך המסלול ברגל
  function walk(tx, tz, o = {}) {
    if (P.vehicle()) return { why: 'inVehicle' };
    const k0 = key(), N = 3; let ticks = 0, fp = null, wi = 0, planT = 0, last = { ...P.position() }, still = 0, tries = 0, blocked = 0;
    const ret = (why) => { off(); mouseHold(false); const p = P.position(); return { why, ticks, d: Math.round(Math.hypot(tx - p.x, tz - p.z) * 10) / 10, x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, tries, blocked }; };
    mouseHold(true);
    while (ticks < (o.max || 1800)) {
      const p = P.position(), d = Math.hypot(tx - p.x, tz - p.z);
      if (d < (o.near || 1.2)) return ret('there');
      if (!fp || planT <= 0 || wi >= fp.path.length) { fp = footPath(tx, tz); wi = 0; planT = 300; if (!fp.reach) blocked++; if (!fp.path.length) { if (++tries > 6) return ret('stuck'); fp.path = [[tx, tz]]; } if (blocked > 8 && d > 4) return ret('blocked'); }
      while (wi < fp.path.length - 1 && Math.hypot(fp.path[wi][0] - p.x, fp.path[wi][1] - p.z) < 1.1) wi++;
      const w = fp.path[Math.min(wi, fp.path.length - 1)], w2 = fp.path[Math.min(wi + 1, fp.path.length - 1)];
      const wd = Math.hypot(w[0] - p.x, w[1] - p.z); if (wd < 0.6 && wi >= fp.path.length - 1 && d > 1.6) planT = 0;
      const want = hd((w[0] + w2[0]) / 2 - p.x, (w[1] + w2[1]) / 2 - p.z);
      const dy = wrap(want - camYaw());
      if (Math.abs(dy) > 0.03) mouse(Math.max(-220, Math.min(220, dy / 0.0028 * 0.32)), 0);
      set('up', Math.abs(dy) < 0.8); set('boost', d > 6 && !o.slow && Math.abs(dy) < 0.5);
      T.step(N); ticks += N; planT -= N;
      const q = P.position(); if (Math.hypot(q.x - last.x, q.z - last.z) > 0.6) { last = { x: q.x, z: q.z }; still = 0; } else still += N;
      if (still > 90) { still = 0; planT = 0; tries++; if (tries > 8) return ret('stuck'); set('up', false); hold(tries % 2 ? 'left' : 'right'); for (let k = 0; k < 24; k += N) T.step(N); release(tries % 2 ? 'left' : 'right'); ticks += 24; }
      if (key() !== k0 && o.until !== 'none') return ret('step');
      if (P.vehicle()) return ret('vehicle');
    }
    return ret('timeout');
  }
  // המצלמה המצוירת מפגרת אחרי הסיבוב (החלקה לפי פריימים): מסובבים, מחכים לה בפריימים בודדים, ואז מתקנים — אחרת מסתובבים יותר מדי
  const look = (tx, tz, n = 40) => { mouseHold(true); for (let i = 0; i < n; i += 14) { const p = P.position(), dy = wrap(hd(tx - p.x, tz - p.z) - camYaw()); mouse(dy / 0.0028 * 0.95, 0); for (let k = 0; k < 14; k++) T.step(1); } mouseHold(false); };

  // המסלול על הכבישים, בהיסט לנתיב הימני
  function road(a, b, k = 1) { // k: כמה ימינה מהאמצע (1 — כרגיל; פחות — עוקפים שורה של חונים)
    const r = net.route(a, b);
    const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? [p[0], p[1]] : [p.x, p.z])) : [[a.x, a.z]];
    if (pts.length < 2) pts.push([b.x, b.z]);
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const c = net.nearest(pts[i][0], pts[i][1], { maxDist: 30 }), w = c ? (net.classes[c.cls] || {}).width || 8 : 0, off = Math.min(4.5, w * (c && /highway|avenue/.test(c.cls) ? 0.22 : 0.14)) * k; // ברחוב חונים לאורך המדרכה: נוהגים קרוב לקו האמצע
      out.push([pts[i][0] - ((q[1] - p[1]) / L) * off, pts[i][1] + ((q[0] - p[0]) / L) * off]);
    }
    const e = out[out.length - 1];
    if (Math.hypot(e[0] - b.x, e[1] - b.z) > 3) out.push([b.x, b.z]);
    return out;
  }
  // מעקב/מרדף: בכל חצי שנייה מסלול חדש אל המטרה, ומהירות לפי הפער הרצוי
  function tail(o = {}) {
    const k0 = key(); let ticks = 0, r = { maxK: 0, hits: 0 }, dmin = 1e9, dmax = 0, maxK = 0, hits = 0, revs = 0;
    const ret = (why) => { off(); const p = P.position(); return { why, ticks, dmin: Math.round(dmin), dmax: Math.round(dmax), maxK, hits, revs, x: Math.round(p.x), z: Math.round(p.z), dmg: r.dmg || 0, dmg0: 0 }; };
    while (ticks < (o.max || 1200)) {
      const a = M.active(); if (key() !== k0 || !a) return ret('step'); if (!a.target) return ret('notarget');
      const p = P.position(), t = a.target, d = Math.hypot(t.x - p.x, t.z - p.z); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
      let sp = o.speed || 34;
      if (o.gap) sp = d < o.gap - 12 ? 0 : d < o.gap ? 7 : d < o.gap + 25 ? 14 : 27;
      if (sp === 0) { off(); const v = V.get(P.vehicle()); set('down', v && v.speed > 0.5); T.stepOnly(12); ticks += 12; off(); continue; }
      let pts = d > 40 && !o.boat ? road({ x: p.x, z: p.z }, { x: t.x, z: t.z }) : null;
      pts = pts || [[p.x, p.z], [t.x, t.z]];
      r = drive(pts, { speed: sp, race: true, chase: true, chaseTicks: 45, max: 60, boost: !o.gap && d > 30, boat: o.boat, chaseVid: V.nearest(t.x, t.z, 6) });
      ticks += r.ticks || 1; maxK = Math.max(maxK, r.maxK || 0); hits += r.hits || 0;
      const v = V.get(P.vehicle()); if (!v) return ret('novehicle');
      if (Math.abs(v.speed) < 0.8) { stuckTail = (stuckTail || 0) + 1; if (stuckTail > 4) { stuckTail = 0; revs++; hold('down'); hold(revs % 2 ? 'left' : 'right'); T.stepOnly(80); off(); ticks += 80; } } else stuckTail = 0;
    }
    return ret('timeout');
  }
  let stuckTail = 0;

  // מסלול על המים — BFS ברשת 20 מ'
  function waterPath(x0, z0, x1, z1) {
    const G = 20, w = (i, j) => i >= 0 && j >= 0 && i <= 200 && j <= 200 && [[0, 0], [7, 7], [-7, 7], [7, -7], [-7, -7]].every(([a, b]) => W.isWater(i * G + a, j * G + b));
    const si = Math.round(x0 / G), sj = Math.round(z0 / G), ti = Math.round(x1 / G), tj = Math.round(z1 / G);
    const prev = new Map([[si * 1000 + sj, -1]]), q = [[si, sj]]; let end = null, bd = 1e9, near = null;
    while (q.length) {
      const [i, j] = q.shift(); const d = Math.hypot(i - ti, j - tj); if (d < bd) { bd = d; near = [i, j]; } if (d < 1) { end = [i, j]; break; }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = (i + a) * 1000 + j + b; if (!prev.has(k) && w(i + a, j + b)) { prev.set(k, i * 1000 + j); q.push([i + a, j + b]); } }
    }
    end = end || near; const out = []; let k = end[0] * 1000 + end[1];
    while (k !== -1) { out.push([Math.floor(k / 1000) * G, (k % 1000) * G]); k = prev.get(k); }
    out.reverse(); out[0] = [x0, z0];
    const clear = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += 8) { const x = a[0] + (b[0] - a[0]) * d / L, z = a[1] + (b[1] - a[1]) * d / L; if (![[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].every(([p, q2]) => W.isWater(x + p, z + q2))) return d < 25; } return true; };
    const sm = [out[0]]; let i = 0; while (i < out.length - 1) { let j = out.length - 1; while (j > i + 1 && !clear(out[i], out[j])) j--; sm.push(out[j]); i = j; }
    if (W.isWater(x1, z1)) sm.push([x1, z1]);
    return sm.length > 1 ? sm : [[x0, z0], [x1, z1]];
  }

  function status(full) {
    const a = M.active(), p = P.position(), vid = P.vehicle(), v = vid && V.get(vid), U = T.api('ui');
    const o = { tick: ticks0, tod: Math.round(T.api('core').time().tod * 100) / 100, a, p: { x: p.x, y: p.y, z: p.z, h: p.heading }, mode: P.mode(), vid: vid || null, v: v ? { type: v.type, kind: (V.spec(v.type) || {}).kind, dmg: v.damage || 0, spd: v.speed || 0 } : null,
      in: (() => { try { const w = T.api('home').walker(); return w ? { x: w.x, z: w.z, f: w.f } : null; } catch { return null; } })(), ext: (() => { try { return T.api('home').levels().ext; } catch { return 0; } })(),
      money: T.api('economy').money(), wanted: wanted(), ui: !!U.isOpen(), rm: roomState(), real: M.realState ? M.realState() : null };
    if (!a || full) { const S = T.state(); Object.assign(o, { avail: M.available(), retry: S.missions.retry, done: S.missions.done, next: S.ui.storyNext, prompt: S.ui.prompt, objective: S.ui.objective, open: S.ui.open }); }
    return o;
  }
  return { inRoom, setBlocks, roomWalk, roomTo, enterRoom, roomState, indoor, indoorPush, takeEvents, road, footPath, draw, ticks: () => ticks0, step: (n) => simStep(n), key, tkey, hold, release, tap, off, mouse, drive, tail, walk, look, mouseHold, waterPath, status, camYaw, wanted, wrap };
};

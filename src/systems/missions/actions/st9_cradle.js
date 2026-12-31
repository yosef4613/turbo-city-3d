// m47 "גשר בשמיים" (פרק 9, מכונה 168): עגלת מנקי החלונות תקועה מתחת לגשר התאומים, 118 מ' מעל הרחוב.
//   m47_bridge — על רצפת הזכוכית: מסתכלים למטה, משלשלים חבל, גדליה תופס אותו, ומושכים בכננת רק בין משב למשב.
// הרוח: createGusts (st9_dkit.js) — אזהרה, ואז משב. מי שמושך בזמן המשב — הכבל מחליק. שלוש החלקות — "נסה שוב". אף אחד לא נופל: המעצור תופס.
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { tools, lerp, smooth, seen } from './st7_kit.js';
import { pic } from './st9_kit.js';
import { clamp, headingOf, easy, fails, lose, won, keepFails, readFails, meter, createGusts } from './st9_dkit.js';

const LOW = 15, TOP = 0.15, OUT_T = 3.55, LOOKS9 = {
  gedalia: { height: 1.74, age: 58, build: { width: 1.14, belly: 0.5 }, skin: '#c08a64', hair: { style: 'short', color: '#8d8780' }, beard: { style: 'full', color: '#a39c94' }, outfit: { top: 'overalls', shirt: '#e8e4d6', main: '#2f6f9f', trousers: '#2f6f9f' }, accessories: ['kippah'] },
  leizer: { height: 1.83, age: 27, build: { width: 0.9 }, skin: '#d3a07a', hair: { style: 'short', color: '#2b211a' }, beard: { style: 'short', color: '#2b211a' }, outfit: { top: 'overalls', shirt: '#f0ead8', main: '#d0702a', trousers: '#d0702a' }, accessories: ['kippah'] },
};

function bridgeStage(k) {
  const { E, s, st, P } = k, T = tools(k), city = E.api('city');
  let booted = 0, mode = 'open', A = null, C = null, winch = null, rope = null, cables = [], t = 0, p = 0, strain = 0, slips = 0, slipT = 0, low = 0, swing = 0, sv = 0, rs = 0, rv = 0, G = null, pull = false, cut = 0, caught = false, slack = 0, end = false, handle = null, inn = [0, 0], missN = 0, view = '';
  const D = () => city.decks && city.decks();
  // ---------- מסגרת הגשר: s לאורכו (מזרחה), t לרוחבו (דרומה), y מעל הרצפה ----------
  function frame() {
    const d = D().def('twins_bridge'), a = d.spots.west, b = d.spots.east, L = Math.hypot(b.x - a.x, b.z - a.z); A = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L }; A.y = d.ground(A.x, A.z);
    A.W = (q, r, y = 0) => ({ x: A.x + A.ux * q - A.uz * r, y: A.y + y, z: A.z + A.uz * q + A.ux * r }); A.S = headingOf(-A.uz, A.ux); // דרומה, החוצה
  }
  function open() {
    if (D().active() === 'twins_bridge') { boot(); return; } booted = 1; T.fade(true, 1); if (E.pos().vid) P.exit(true); leave(0);
  }
  // הפנים עוד נטענים או פתוחים — מחכים, יוצאים, ורק אז עולים לגשר
  function leave(n) {
    const R = city.rooms && city.rooms(), q = R && R.state ? R.state() : 'out'; if (q !== 'out' && n < 200) { if (q === 'in') R.exit(); k.after(0.15, () => leave(n + 1)); return; }
    k.after(0.25, () => { D().open('twins_bridge', { spot: 'west' }); k.after(0.2, () => { boot(); T.fade(false, 600); }); });
  }
  const M = () => ({ steel: mat('#c9d2d8', { r: 0.4, m: 0.5 }), dark: mat('#39424b', { r: 0.6, m: 0.3 }), blue: mat('#2f6fae', { r: 0.6, m: 0.1 }), yel: mat('#f2b01e', { r: 0.6, m: 0 }), wood: mat('#9a7346', { r: 0.9, m: 0 }), rope: mat('#d9c08a', { r: 0.95, m: 0 }) });
  function line(m, r = 0.022) { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 5), m); q.userData.free = false; q.frustumCulled = false; const a = new THREE.Vector3(), b = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0); q.set = (u, v) => { a.set(u.x, u.y, u.z); b.set(v.x, v.y, v.z); const L = a.distanceTo(b) || 0.01; q.position.copy(a).add(b).multiplyScalar(0.5); q.scale.set(1, L, 1); b.sub(a).multiplyScalar(1 / L); q.quaternion.setFromUnitVectors(U, b); }; k.add(q); k.onDispose(() => q.geometry.dispose()); return q; }
  function boot() {
    booted = 2; try { E.api('ui').closeChoice(); } catch { /* */ } frame(); D().quiet(true); k.onDispose(() => D().quiet(false)); const m = M(), d = st.stgData; readFails(k, d); const ez = easy(k); G = createGusts(ez ? { calm: [6.5, 8.5], warn: 2.2, blow: 2, seed: 7 } : { calm: [4.4, 6.4], warn: 1.5, blow: 2.6, seed: 3 + fails(k) });
    // העגלה: רצפה, מעקה, גלגלות, דלי ומגב
    C = new THREE.Group(); const add = (o, x, y, z) => { o.position.set(x, y, z); C.add(o); return o; }; add(box(3.4, 0.12, 1.0, m.steel), 0, 0, 0);
    for (const z of [-0.5, 0.5]) { for (const y of [0.55, 1.05]) add(box(3.4, 0.05, 0.05, y > 1 ? m.yel : m.steel), 0, y, z); add(box(3.4, 0.24, 0.03, m.blue), 0, 0.16, z); for (const x of [-1.67, 0, 1.67]) add(box(0.05, 1.05, 0.05, m.steel), x, 0.55, z); }
    for (const x of [-1.67, 1.67]) { add(box(0.05, 0.05, 1.0, m.yel), x, 1.05, 0); add(box(0.08, 2.0, 0.08, m.dark), x, 1.0, 0); add(cyl(0.12, 0.1, m.dark), x, 2.0, 0); } const pail = cyl(0.15, 0.3, m.blue); add(pail, 0.25, 0.21, 0.18); add(box(0.5, 0.04, 0.04, m.dark), -0.2, 0.1, -0.3); C.rotation.order = 'YXZ'; k.add(C);
    cables = [line(m.dark, 0.018), line(m.dark, 0.018)]; rope = line(m.rope, 0.026);
    // הכננת: תוף וידית על הרצפה, וזרוע שיוצאת מהחלון
    winch = new THREE.Group(); const w = (o, x, y, z) => { o.position.set(x, y, z); winch.add(o); return o; }; w(box(0.9, 0.1, 0.8, m.dark), 0, 0.05, 0); for (const x of [-0.36, 0.36]) w(box(0.08, 0.8, 0.5, m.yel), x, 0.45, 0); const drum = w(cyl(0.2, 0.62, m.rope), 0, 0.62, 0); drum.rotation.z = Math.PI / 2; handle = new THREE.Group(); handle.position.set(0.44, 0.62, 0); const h1 = box(0.05, 0.42, 0.05, m.steel); h1.position.y = 0.2; const h2 = cyl(0.03, 0.24, m.wood); h2.rotation.z = Math.PI / 2; h2.position.set(0.12, 0.4, 0); handle.add(h1, h2); winch.add(handle);
    const o = A.W(0, 1.05); winch.position.set(o.x, o.y, o.z); winch.rotation.y = -Math.atan2(A.uz, A.ux); k.add(winch); const arm = box(0.12, 0.12, 3.2, m.yel), q = A.W(0, 2.35, 2.35); arm.position.set(q.x, q.y, q.z); arm.rotation.y = winch.rotation.y; k.add(arm); const leg = box(0.1, 2.3, 0.1, m.yel), l = A.W(0, 0.95, 1.15); leg.position.set(l.x, l.y, l.z); leg.rotation.y = winch.rotation.y; k.add(leg);
    for (const id of ['gedalia', 'leizer']) { const v = cr(id === 'gedalia' ? -0.8 : 0.95, 0.1, 0.06); k.npc(id, { x: v.x, z: v.z, y: v.y, h: A.S + Math.PI }, { look: LOOKS9[id] }); follow(id); }
    { const a = A.W(-2.7, 1.15), b = A.W(-7.2, 0.4); k.npc('elyakim', { x: a.x, z: a.z, y: a.y, h: A.S }, { keep: true }); k.npc('yoni', { x: b.x, z: b.z, y: b.y, h: A.S + 1.6 }, { keep: true }); }
    p = d && d.p ? d.p : 0; caught = p > 0 || !!(d && d.c); low = caught ? 1 : 0; mode = caught ? 'pull' : 'look'; st.phase = caught ? 'p' + Math.round(p * 10) : 'look'; if (mode === 'pull') { stand(); T.mark('glass'); } k.dirty();
  }
  const follow = (id) => k.N && k.N.follow(id, () => { const i = id === 'gedalia' ? 0 : 1, u = inn[i], a = cr(i ? 0.95 : -0.8, 0.1, 0.06); if (!u) return { ...a, heading: A.S + Math.PI + (i ? 0.25 : -0.2), state: 'stand' }; const b = A.W(i ? 1.7 : -1.5, 0.2), e = smooth(u); return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) + Math.sin(e * Math.PI) * 0.75, z: lerp(a.z, b.z, e), heading: A.S + Math.PI, state: u > 0 && u < 1 ? 'walk' : 'stand', speed: u < 1 ? 1.4 : 0 }; });
  const depth = () => lerp(LOW, TOP, p), cr = (x, y, z) => { const r = OUT_T + Math.sin(swing) * 0.5, q = A.W(x + Math.sin(swing) * (0.35 + depth() * 0.1), r + z, y - depth()); return q; }; // נקודה בעגלה
  const stand = () => { const q = A.W(0.05, 0.25); P.teleport(q.x, q.z, A.S); };
  const atWinch = () => { const q = A.W(0, 0.3), e = E.pos(); return Math.hypot(e.x - q.x, e.z - q.z) < 1.5; };
  function draw(dt) {
    sv += (-swing * 2.2 - sv * 0.5 + G.f * 0.75 * Math.sin(t * 1.9)) * dt; swing += sv * dt; const o = A.W(Math.sin(swing) * (0.35 + depth() * 0.1), OUT_T + Math.sin(swing) * 0.5, -depth()); C.position.set(o.x, o.y, o.z); C.rotation.set(0, -Math.atan2(A.uz, A.ux) + swing * 0.12, (p < 0.02 ? 0.1 : 0.03) + swing * 0.35);
    [-1.67, 1.67].forEach((x, i) => { const a = cr(x, 2, 0), up = A.W(x, OUT_T, 46); cables[i].set(a, up); });
    // החבל שלנו: מהתוף אל קצה הזרוע, ומשם למטה — עד הידיים של גדליה או עד הקצה החופשי שמתנדנד
    rv += (-rs * 1.7 - rv * 0.35 + (0.5 + G.f * 1.8) * Math.sin(t * 1.3) * 0.55) * dt; rs += rv * dt; const tip = A.W(0, OUT_T, 2.3), y1 = caught ? null : A.W(rs * 1.9 * low, OUT_T + 0.1, 2.0 - low * (LOW - 0.6 + 2)); rope.set(tip, caught ? cr(0, 2.05, 0) : y1); rope.visible = mode !== 'look'; handle.rotation.x = -(caught ? p * 60 : low * 24);
  }
  // ---------- צילום: בפנים ליד הכננת; במשב — בחוץ, מהצד, עם כל הגובה מתחת ----------
  function shots() {
    if (mode === 'pull' || mode === 'catch' || mode === 'lower') {
      const out = mode !== 'lower' && (G.on || G.warn || slipT > 0 || mode === 'catch') || (mode === 'pull' && !pull && p < 0.4), key = out ? 'out' : 'in', c = cr(0, 1, 0); if (key !== view) { view = key; cut = t; }
      if (out) { const y = -depth() * 0.55, q = A.W(6.8, OUT_T + 7.5 + depth() * 0.35, y + 2.6 + Math.sin(t * 9) * 0.03 * G.f); T.hold({ x: q.x, y: q.y, z: q.z, lx: c.x, ly: lerp(c.y, A.y, 0.35), lz: c.z, fov: 48 }); } else { const q = A.W(2.7, -1.25, 2.55), l = A.W(-0.5, 3.2, -depth() * 0.22 - 0.1); T.hold({ x: q.x, y: q.y, z: q.z, lx: l.x, ly: l.y, lz: l.z, fov: 62 }); }
    }
  }
  function haul() { // נכנסים אחד אחד דרך החלון הפתוח, והדלי אחרון
    mode = 'in'; st.phase = 'in'; meter(null); T.hint([], null); k.pose(null); k.lock(true); k.cinema(true); const q = A.W(-4.4, -1.2, 2.1), l = A.W(0.4, 1.4, 1.0); T.hold({ x: q.x, y: q.y, z: q.z, lx: l.x, ly: l.y, lz: l.z, fov: 58 }); T.say('up'); const a = A.W(1.0, -0.9); P.teleport(a.x, a.z, A.S);
    [0, 1].forEach((i) => k.after(1.4 + i * 1.9, () => { k.sound('step'); k.onTick((dt) => { if (inn[i] < 1) inn[i] = Math.min(1, inn[i] + dt / 1.5 + (inn[i] ? 0 : 0.001)); }); }));
    k.after(5.6, () => { // מדברים בקצה הגשר, בחצי עיגול מול הדלת: מאחורי כל דובר הקיר הכחול והדלת, ולא עמוד וקורה של החלון שנחתכים מאחורי הראש
      const E1 = A.S - Math.PI / 2, at47 = { yoni: [-7.2, -1.0, 0.6, 1.6, -0.85], yosef: [-6.85, -0.3, -0.3, 1.66, -1.0], client: [-6.95, 0.42, -0.3, 1.62, 0], elyakim: [-7.1, 1.05, -0.6, 1.16, 0.9] }, spot = (id) => { const [q, r, h] = at47[id]; return { ...A.W(q, r), h: E1 + h }; };
      for (const id of ['gedalia', 'leizer']) if (k.N) k.N.follow(id, null); k.npc('leizer', spot('client'), { look: LOOKS9.leizer }); k.npc('gedalia', { ...A.W(-7.85, -0.55), h: E1 }, { look: LOOKS9.gedalia }); k.npc('elyakim', spot('elyakim'), { keep: true }); k.npc('yoni', spot('yoni'), { keep: true }); { const y = spot('yosef'); P.teleport(y.x, y.z, y.h); }
      const w = A.W(-3.2, 0, 1.95), v = A.W(-7.4, 0, 1.12); mode = 'talk'; const pg = pic(k, 'm47'), near = (id) => { const [q, r, , y, cr1] = at47[id], c = A.W(-4.4, cr1, y + 0.12), l = A.W(q, r, y - 0.05); return { x: c.x, y: c.y, z: c.z, lx: l.x, ly: l.y, lz: l.z, fov: 20 }; }, shots = Object.fromEntries((s.lines || []).slice(1).filter((l) => at47[l.char]).map((l) => [l.id, near(l.char)]));
      k.dialogue(s.lines || [], { shots, wide: { x: w.x, y: w.y, z: w.z, lx: v.x, ly: v.y, lz: v.z, fov: 32 }, alias: { client: 'leizer' }, onLine: (id) => { if (id === s.color) pg.color(); }, holdCam: true, then: () => { T.fade(true, 600); k.after(0.8, () => { end = true; }); } }); });
  }
  return {
    reopen: true,
    tick(dt) {
      if (!booted) open(); if (booted < 2) return 'hold'; t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (end) { const q = k.place('twin_towers', 'foot') || k.poi('twin_towers'); D().close(); P.teleport(q.x, q.z, q.heading || 0); T.fade(false, 700); return won(k); }
      if (mode !== 'in' && mode !== 'talk' && D().active() !== 'twins_bridge') { booted = 0; mode = 'open'; for (const o of [C, winch]) if (o) o.visible = false; st.stgData = keepFails(k, { p, c: caught ? 1 : 0 }); return 'hold'; } // יצאו מהגשר — חוזרים אליו
      const was = G.warn; const hit = G.tick(dt); if (G.warn && !was && mode !== 'look') { k.sound('ding'); } if (hit) { k.sound('whoosh'); try { E.api('audio').play('wind', { volume: 0.6 }); } catch { /* */ } } draw(dt); slipT = Math.max(0, slipT - dt);
      const ez = easy(k), dn = E.actionDown() && atWinch();
      if (mode === 'lower') { k.lock(dn || low > 0.02); if (dn) { low = clamp(low + dt / 3.4); k.pose('work'); } else k.pose(null); meter({ label: 'החבל יורד', k: low, color: '#5cc87a', hint: dn ? '' : 'F — להחזיק' }); if (low >= 1) { mode = 'catch'; st.phase = 'catch'; k.pose(null); k.dirty(); } shots(); return 'hold'; }
      if (mode === 'catch') { const near = 1 - clamp(Math.abs(rs * 1.9) / 1.5), good = Math.abs(rs * 1.9) < (missN > 2 || ez ? 0.8 : 0.45); k.good = good; meter({ label: good ? 'עכשיו!' : 'החבל מתנדנד', k: near, color: good ? '#5cc87a' : '#f2b33a', hint: 'F — כשהוא מעל הידיים של גדליה' }); shots(); return 'hold'; }
      if (mode === 'pull') {
        pull = dn && slipT <= 0 && !k.await; k.lock(true); if (!E.actionDown()) k.await = false;
        if (pull) { p = clamp(p + dt / (ez ? 13 : 17) * (1 - 0.7 * G.f)); strain = clamp(strain + (G.f > 0.12 ? G.f * (ez ? 0.55 : 1.05) : -0.35) * dt, 0, 1); k.pose('work'); if ((slack += dt) > 0.62) { slack = 0; k.sound('click'); } } else { strain = Math.max(0, strain - 0.6 * dt); k.pose(null); }
        if (strain >= 1) { slips++; strain = 0; p = Math.max(0, p - 0.16); slipT = 1.5; k.await = true; sv += 0.5; k.sound('clank'); k.sound('brake'); T.say('swing', null, 9); if (slips >= (ez ? 6 : 3)) { k.lock(false); return lose(k, 'slip'); } k.dirty(); }
        const c = Math.floor(p * 3); if (c > (k.c3 || 0)) { k.c3 = c; st.phase = 'p' + c; if (c === 1) T.say('half'); }
        meter({ label: slipT > 0 ? 'הכבל החליק!' : G.on ? 'משב! לא למשוך' : G.warn ? 'רוח מתקרבת…' : `עוד ${Math.max(1, Math.round(depth()))} מ׳`, k: strain > 0.05 ? strain : p, color: strain > 0.05 || G.on ? '#e5533d' : G.warn ? '#f2b33a' : '#5cc87a', hint: G.on ? (pull ? 'לעזוב את F!' : 'ככה. המעצור מחזיק') : pull ? '' : 'F — להחזיק: למשוך' }); if (G.on && !k.on0) k.dirty(); k.on0 = G.on;
        if (G.on) T.say('gust', null, 40); else if (T.said('gust') && !G.warn && G.t > 2) T.say('lull'); if (p >= 1) haul(); shots(); return 'hold';
      }
      return 'hold';
    },
    interact() {
      const e = E.pos(); if (mode === 'look') { const g = A.W(-1.5, 0); if (Math.hypot(e.x - g.x, e.z - g.z) > 1.6) return false; mode = 'down'; k.lock(true); k.cinema(true); const a = A.W(-2.6, -0.5, 1.9), b = cr(0, 0.6, 0); T.hold({ x: a.x, y: a.y, z: a.z, lx: lerp(a.x, b.x, 0.8), ly: A.y - 9, lz: lerp(a.z, b.z, 0.8), fov: 58 }); k.after(1.2, () => { const q = A.W(5.2, OUT_T + 5, -LOW + 4), c = cr(0, 1.1, 0); T.hold({ x: q.x, y: q.y, z: q.z, lx: c.x, ly: c.y, lz: c.z, fov: 50 }); T.say('glass', () => { k.cinema(false); k.cam(null); k.lock(false); mode = 'lower'; st.phase = 'lower'; k.dirty(); }); }); return true; }
      if (mode === 'lower') return atWinch(); if (mode === 'catch') { if (k.good) { caught = true; mode = 'pull'; st.phase = 'p0'; p = 0; k.await = true; k.sound('clank'); T.say('rope'); stand(); k.dirty(); } else { missN++; k.sound('whoosh'); } return true; } return mode === 'pull';
    },
    target() { if (booted < 2) return null; const q = mode === 'look' ? A.W(-1.5, 0) : mode === 'lower' && !atWinch() ? A.W(0, 0.3) : null; return q ? { x: q.x, z: q.z, y: q.y, radius: 1.2, label: mode === 'look' ? 'רצפת הזכוכית' : 'הכננת' } : null; },
    objective: () => (mode === 'look' ? 'F — הסתכל למטה, דרך הזכוכית' : mode === 'lower' ? (atWinch() ? 'F — החזק: שלשל את החבל' : 'לך אל הכננת') : mode === 'catch' ? 'F — כשהחבל מעל הידיים של גדליה' : mode === 'pull' ? (G && G.on ? 'משב רוח! לא מושכים' : 'F — החזק: משוך בכננת, רק בין המשבים') : 'הם בפנים'),
    help: () => (mode === 'pull' ? 'מחזיקים F כשהאוויר שקט. כשיש משב עוזבים, והמעצור מחזיק את העגלה.' : ''),
    save: () => (booted < 2 ? st.stgData || null : keepFails(k, { p: mode === 'in' || mode === 'talk' ? 0.97 : Math.floor(p * 3) / 3, c: caught ? 1 : 0 })),
    exit() { meter(null); k.pose(null); k.lock(false); if (!end) { /* כישלון או עצירה: נשארים על הגשר */ } },
    debug: () => ({ mode, p: +p.toFixed(2), strain: +strain.toFixed(2), slips, gust: G ? (G.on ? 2 : G.warn ? 1 : 0) : 0, good: !!k.good, low: +low.toFixed(2), glass: A && A.W(-1.5, 0), win: A && A.W(0, 0.3), easy: easy(k) }),
  };
}
export const STAGES = { m47_bridge: seen(bridgeStage) };

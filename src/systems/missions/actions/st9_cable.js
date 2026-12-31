// m43 "ארגז על חוט" (פרק 9, מכונה 135): אליקים ליד הרכבל, הירידה, והתיקון על גג הקרון.
//   m43_meet — ליד התחנה העליונה: אליקים, יוני והדף של המייסד
//   m43_ride — עולים לקרון. 36 מ' מעל היער ענף נתקע בגלגלת והקו נעצר: יוסף על הגג, מושך ברגיעה ומרפה ברוח.
//              הענף נופל, הקו זז, ואליקים רואה את העיר. עד הרציף שלמטה.
// בלי כישלון: מי שמושך ברוח — הקרון מתנדנד והענף נתפס שוב קצת. אחרי שתי פעמים הרגיעה ארוכה יותר.
// הקרון עצמו: city.cablecar() — rideAt, drive, pose (systems/city/cablecar/index.js).
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { showMeter } from './ch34_kit.js';
import { tools, seen, crew, pic, dist, clamp, smooth, lerp, groundY, DAY } from './st9_kit.js';

const MEET = { x: 3420, z: 575 };
const START = 14, STOP = 255, ROOF = -1.25; // מטרים מהתחנה · גובה גב הגג מתחת לכבל
const Y0 = -3.85; // רצפת הקרון

// המפגש: הקו עובר בדיוק מעל. הצילום הכללי — מהכביש אל הילדים; "תסתובב" — מלמטה, והקרון חולף מעל יוני
const WIDE = (E) => { const y = groundY(E, MEET.x, MEET.z); return { x: MEET.x - 3.4, y: y + 1.9, z: MEET.z + 4.2, lx: MEET.x + 0.4, ly: y + 1.1, lz: MEET.z - 2.2, fov: 46 }; };
const UP = (E) => { const y = groundY(E, MEET.x, MEET.z); return { x: MEET.x - 4.2, y: y + 0.7, z: MEET.z + 3.6, lx: MEET.x + 3.6, ly: y + 5.6, lz: MEET.z - 3.5, fov: 62 }; };
function meetStage(k) {
  const { E, s } = k, T = tools(k); let mode = 'go', C = null, line = ''; void T;
  return {
    reopen: true,
    enter() { DAY(E); C = crew(k); C.park('elyakim', { x: MEET.x + 1.2, z: MEET.z - 2.4, h: Math.PI }); C.park('yoni', { x: MEET.x - 0.6, z: MEET.z - 2.8, h: Math.PI - 0.4 }); },
    tick() {
      const p = E.pos();
      if (mode === 'go' && dist(p, MEET) < 7 && !p.vid) { mode = 'talk'; pic(k, 'm43'); if (s.lines && s.lines.length) k.dialogue(s.lines, { wide: WIDE(E), shots: { 'm43.14': 'yosef', 'm43.15': UP(E) }, onLine(id) { line = id; const c = id === 'm43.15' && E.api('city').cablecar && E.api('city').cablecar(); if (c && !c.riding()) c.passAt('top', 62); }, then: () => { mode = 'end'; } }); else mode = 'end'; }
      if (mode === 'end') { C.free(); return 'done'; }
      return 'hold';
    },
    target: () => (mode === 'go' ? { x: MEET.x, z: MEET.z, label: 'אליקים', radius: 6 } : null),
    crew: () => C, debug: () => ({ mode, line }),
  };
}

// הענף: תקוע לרוחב הגלגלת, עם עלים וקן ריק
function makeBranch() {
  const g = new THREE.Group(), w = mat('#5a432c', { r: 0.95, m: 0 }), w2 = mat('#6e5436', { r: 0.95, m: 0 }), nest = mat('#8a6f45', { r: 1, m: 0 });
  const put = (o, x, y, z, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = false; g.add(o); return o; };
  put(cyl(0.055, 2.3, w), 0.1, 0, 0, 0, Math.PI / 2 - 0.06); put(cyl(0.032, 0.95, w2), 0.75, 0.24, 0.16, 0.5, -0.7); put(cyl(0.028, 0.8, w2), -0.6, 0.2, -0.16, -0.6, 0.8); put(cyl(0.024, 0.6, w2), 0.35, 0.2, -0.2, -0.9, 0.2);
  put(cyl(0.15, 0.1, nest), 0.62, 0.12, 0.02); put(cyl(0.1, 0.04, w), 0.62, 0.17, 0.02);
  // עלים: רשת מופעים אחת
  const geo = new THREE.PlaneGeometry(0.17, 0.11), m = new THREE.MeshStandardMaterial({ color: 0x5f8a3a, roughness: 0.9, side: THREE.DoubleSide }), N = 84, L = new THREE.InstancedMesh(geo, m, N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), c = new THREE.Color(), r = (i, n) => { const q = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return q - Math.floor(q); };
  const ends = [[1.05, 0.5, 0.35], [-0.95, 0.45, -0.32], [0.45, 0.42, -0.42], [1.2, -0.02, 0], [-1.0, 0.08, 0]];
  for (let i = 0; i < N; i++) { const p = ends[i % 5], a = r(i, 1) * 6.28, R = 0.08 + r(i, 2) * 0.27; V.set(p[0] + Math.cos(a) * R, p[1] + (r(i, 3) - 0.4) * 0.34, p[2] + Math.sin(a) * R); Q.setFromEuler(e.set(r(i, 4) * 6, r(i, 5) * 6, r(i, 6) * 6)); M.compose(V, Q, O); L.setMatrixAt(i, M); L.setColorAt(i, c.setHSL(0.22 + r(i, 7) * 0.08, 0.5, 0.36 + r(i, 8) * 0.2)); }
  L.frustumCulled = false; g.add(L);
  return { g, dispose() { g.removeFromParent(); geo.dispose(); m.dispose(); L.dispose(); } };
}
// הרוח: פסים ועלים שעפים לרוחב, סביב הקרון
function makeWind() {
  const N = 46, geo = new THREE.BufferGeometry(), a = new Float32Array(N * 6), m = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), o = new THREE.LineSegments(geo, m), S = [];
  geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.frustumCulled = false;
  for (let i = 0; i < N; i++) S.push([Math.random() * 16 - 8, Math.random() * 6 - 3.6, Math.random() * 12 - 7, 0.5 + Math.random()]);
  return { o, tick(dt, q) { m.opacity = 0.42 * q; o.visible = q > 0.02; if (!o.visible) return; S.forEach((s, i) => { s[0] += dt * (9 + 9 * s[3]); if (s[0] > 8) s[0] -= 16; const y = s[1] + Math.sin(s[0] * 0.7 + i) * 0.16, l = 0.5 + s[3] * 0.8; a.set([s[0], y, s[2], s[0] - l, y - 0.05, s[2] + 0.02], i * 6); }); geo.attributes.position.needsUpdate = true; }, dispose() { o.removeFromParent(); geo.dispose(); m.dispose(); } };
}

function rideStage(k) {
  const { E, st } = k, T = tools(k), city = E.api('city'), CC = city.cablecar && city.cablecar(), sway = { x: 0, z: 0 }, vel = { x: 0, z: 0 };
  let mode = 'go', booted = false, C = null, P = null, D = null, t = 0, q = 0, br = null, wind = null, rig = null, orbit = 0;
  let ph = 'talk', pt = 0, gust = 0, slips = 0, stun = 0, pulled = 0, fall = null, first = true, kick = 0, saidGust = false, n0 = 0;
  const plat = CC ? CC.platform('top', 10, 6.4) : MEET, KIDS = ['elyakim', 'yoni'];
  const seat = { elyakim: { x: 0.44, z: -0.78, s: 1 }, yoni: { x: -0.42, z: -0.8, s: 1 } }; // על הספסל הקדמי, פונים אלינו
  let pal = 0, out = false; // הילדים עומדים ומסתכלים החוצה

  // נקודה בקרון → עולם. x ימינה, y למעלה מהכבל, z אחורה; נע עם הנדנוד
  function at(x, y, z) { const p = CC.pose(), h = p.heading, c = Math.cos(h), s = Math.sin(h), sx = x - y * sway.z, sz = z + y * sway.x; return { x: p.x + c * sx - s * sz, y: p.y + y + x * sway.z - z * sway.x, z: p.z + s * sx + c * sz, h }; }
  const shot = (a, b, fov) => { const u = at(...a), v = at(...b); return { x: u.x, y: u.y, z: u.z, lx: v.x, ly: v.y, lz: v.z, fov }; };
  function kids() {
    if (C) C.hide(); if (k.N && k.N.companion && !pal) { const c = k.N.companion(); pal = c && c.mode === 'with' ? 2 : 1; k.N.companion({ with: false }); } // "החבר לדרך" לא לוקח את יוני מהקרון
    for (const id of KIDS) {
      const w = seat[id], p = at(w.x, Y0, w.z); k.npc(id, { x: p.x, z: p.z, y: p.y, h: p.h }, { keep: true });
      k.N && k.N.follow(id, () => { if (!CC.pose()) return null; const up = (mode === 'roof' || mode === 'fall') && id === 'elyakim'; const g = up ? at(0.02, -2.05, 0.88) : at(w.x, Y0 + (out ? 0 : 0.02), out ? w.z + 0.36 : w.z); return { x: g.x, y: g.y, z: g.z, heading: g.h + (up || out ? 0 : Math.PI), state: up || out ? 'stand' : 'sit' }; });
    }
  }
  const quiet = (o) => { D = CC.drive({ rate: 1, quiet: true, eye: [0, 0, 0.62], sway, ...o }); D.sway = sway; };
  function aboard(d, then) { if (E.pos().vid) k.P.exit(true); CC.rideAt('top', d); quiet({}); kids(); if (then) then(); }
  const listen = (key, then) => { const g = (k.s.talk || {})[key]; if (!g) { if (then) then(); return; } k.dialogue(g.lines, { kind: g.kind, lock: false, cam: false, cine: false, then }); };

  function boot() {
    booted = true; const d = st.stgData; C = crew(k); P = pic(k, 'm43');
    if (!d || !d.p) { st.phase = 'plat'; return; }
    q = clamp(+d.q || 0, 0, 0.95); slips = d.s | 0; if (d.p === 1) aboard(START, ride); else if (d.p === 2) aboard(STOP, () => { D.rate = 0; climb(true); }); else if (d.p === 3) aboard(STOP + 6, after); else if (d.p === 5) aboard(STOP + 60, () => { P.color(); D.quiet = false; mode = 'down'; st.phase = 'down'; }); else { P.color(); mode = 'land'; }
  }
  function ride() { mode = 'ride'; st.phase = 'ride'; t = 0; k.dirty(); k.after(5, () => listen('ride')); }
  function stop() {
    mode = 'stop'; t = 0; vel.x = 0.55; vel.z = 0.2; k.sound('crash'); k.after(0.4, () => k.sound('creak')); st.phase = 'stop';
    k.after(2.2, () => listen('stuck', () => { mode = 'hatch'; k.dirty(); }));
  }
  function climb(load) {
    mode = 'roof'; st.phase = 'roof'; t = 0; ph = 'talk'; pt = 0; orbit = 0; first = true; saidGust = false; T.hint([], null);
    br = makeBranch(); k.add(br.g); k.onDispose(() => br.dispose()); wind = makeWind(); k.add(wind.o); k.onDispose(() => wind.dispose());
    rig = new THREE.Group(); const y = mat('#e0b23a', { r: 0.7, m: 0.1 }), dk = mat('#2a2e33', { r: 0.7, m: 0.3 }); // פתח בגג, מכסה פתוח, וטבעת הרתמה
    for (const [x, z, w, l] of [[0, 0.6, 0.72, 0.06], [0, 1.2, 0.72, 0.06], [-0.36, 0.9, 0.06, 0.66], [0.36, 0.9, 0.06, 0.66]]) { const b = box(w, 0.1, l, y); b.position.set(x, -1.2, z); b.castShadow = false; rig.add(b); }
    const lid = box(0.74, 0.04, 0.66, dk); lid.position.set(0, -1.02, 1.48); lid.rotation.x = -1.15; lid.castShadow = false; rig.add(lid); k.add(rig);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 6), y); rope.userData.free = false; k.add(rope); rig.userData.rope = rope; k.onDispose(() => rope.geometry.dispose());
    D.cam = false; k.P.setHidden(false); k.pose('reach'); if (load && q >= 0.5) T.mark('half'); k.dirty(); place(0);
  }
  // יוסף ליד הזרוע, מצד ימין של הקרון, ופניו אליה
  function place(dt) {
    const me = at(0.56, ROOF, 0.1), g = CC.pose(), h = g.heading; kick = Math.max(0, kick - dt * 1.6);
    k.P.puppet({ x: me.x, y: me.y - 0.05 * kick, z: me.z, heading: h - Math.PI / 2 - 0.1, roll: -sway.x, pitch: sway.z * 0.5, speed: 0, visible: true });
    k.P.setHidden(false);
    if (br && !fall) { const b = at(-q * 0.35 + 0.02 * Math.sin(t * 23) * (pulled > 0 ? 1 : 0), 0.1 + q * 0.12, 0.05); br.g.position.set(b.x, b.y, b.z); br.g.rotation.set(-sway.x, -h, sway.z + 0.05 + q * 0.5, 'YXZ'); }
    const o = at(0, 0, 0); rig.position.set(o.x, o.y, o.z); rig.rotation.set(sway.x, -h, sway.z, 'YXZ');
    const a = at(0.07, -0.55, 0.05), b = at(0.42, -0.35, 0.1), r = rig.userData.rope, v = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), L = v.length(); r.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); r.scale.set(1, L, 1); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    const w = at(0, -1, 0); wind.o.position.set(w.x, w.y, w.z); wind.o.rotation.y = -h; wind.tick(dt, gust);
    // המצלמה: מהצד ומאחור, העיר למטה מאחורי הקרון. A / D — מסתובבים סביבו
    orbit = clamp(orbit + T.axis('x') * dt * 0.9, -1.1, 0.8); const an = 0.92 + orbit, R = 4.9; T.hold(shot([Math.sin(an) * R, 0.75 + 0.12 * Math.sin(t * 0.5), Math.cos(an) * R], [1.0, -0.15, -1.35], 54));
  }
  const LULL = () => (first ? 6.5 : [4.6, 4.0, 3.6][Math.min(2, Math.floor(q * 3))] * (slips > 1 ? 1.5 : 1)), GUST = () => [2.4, 2.8, 3.1][Math.min(2, Math.floor(q * 3))], WARN = () => (slips > 1 ? 1.5 : 1.0);
  function roof(dt) {
    pt += dt; stun = Math.max(0, stun - dt); const F = !!E.actionDown();
    if (ph === 'talk' && pt > 0.9) { ph = 'gust'; pt = 0; k.sound('whoosh'); T.say('gust', () => { saidGust = true; }); }
    else if (ph === 'gust' && pt > (first ? 3.2 : GUST()) && (!first || saidGust || pt > 9)) { ph = 'lull'; pt = 0; if (first) T.say('lull'); k.dirty(); }
    else if (ph === 'lull' && pt > LULL()) { ph = 'warn'; pt = 0; first = false; k.sound('creak'); }
    else if (ph === 'warn' && pt > WARN()) { ph = 'gust'; pt = 0; k.sound('whoosh'); k.dirty(); }
    const G = ph === 'gust' ? 1 : ph === 'warn' ? 0.28 : 0; gust += (G - gust) * Math.min(1, dt * 3.2);
    const can = ph !== 'talk' && !stun, pull = F && can; pulled = pull ? pulled + dt : 0;
    if (pull && ph === 'gust' && pt > 0.4) { // מושכים ברוח
      stun = 1.5; slips++; q = Math.max(q >= 0.5 ? 0.5 : 0, q - 0.1); vel.z += 0.62; vel.x += 0.25; kick = 1; k.sound('bump'); T.say('swing', null, 12); k.dirty();
    } else if (pull) {
      const a = q; q = Math.min(1, q + dt / 9.5); vel.z += Math.sin(t * 7) * dt * 0.12;
      if (Math.floor(a * 6) !== Math.floor(q * 6)) k.sound(Math.floor(q * 6) % 2 ? 'creak' : 'clank'); if (a < 0.5 && q >= 0.5) T.say('half');
    }
    const want = pull ? 'pull' : 'reach'; if (rig.pose !== want) { rig.pose = want; k.pose(want); }
    const col = ph === 'gust' ? '#d9534a' : ph === 'warn' ? '#e0b23a' : '#5fbf7a';
    showMeter('branch', { label: 'הענף', k: q, color: col, hint: ph === 'gust' ? 'רוח — לא מושכים' : ph === 'warn' ? 'הרוח חוזרת, תרפה' : 'רגיעה — מושכים' });
    if (ph === 'gust' || ph === 'talk') T.hint([], 'להחזיק חזק ולחכות', 'A / D — להסתכל סביב'); else if (ph === 'warn') T.hint([], 'עוזבים את הענף', 'עוד רגע רוח'); else T.hint(['F'], 'החזק — למשוך את הענף', 'A / D — להסתכל סביב');
    if (q >= 1) { mode = 'fall'; t = 0; T.hint([], null); showMeter('branch', null); k.pose('reach'); k.sound('clank'); vel.z -= 0.5; const p = br.g.position; fall = { x: p.x, y: p.y, z: p.z, vy: 1.2, a: 0 }; st.phase = 'after'; k.dirty(); T.say('free', () => { k.after(0.4, () => T.blink(inside)); }); }
  }
  function inside() { k.P.puppet(null); k.pose(null); k.P.setHidden(true); if (rig) { rig.visible = false; rig.userData.rope.visible = false; } if (br) br.g.visible = false; if (wind) wind.o.visible = false; gust = 0; D.cam = true; D.off = false; after(); }
  function after() {
    mode = 'after'; st.phase = 'after'; t = 0; out = true; D.rate = 0; k.dirty(); k.after(0.8, () => { k.sound('clank'); D.rate = 0.02; });
    k.after(3.4, () => { n0 = 1; listen('reveal', () => { n0 = 0; D.quiet = false; D.cam = true; D.off = false; out = false; P.color(); mode = 'down'; st.phase = 'down'; k.dirty(); }); });
  }
  // הגילוי: הקרון והעיר שמתחתיו, ואז הילדים ליד החלון
  function reveal() {
    const id = (E.speaking && E.speaking() || {}).id, i = ['m43.29', 'm43.30', 'm43.31', 'm43.32'].indexOf(id); if (i >= 0) n0 = i + 1; const u = t * 0.12;
    if (n0 !== 3) { D.cam = true; D.off = false; k.cam(null); return; } D.cam = false;
    T.hold(shot([4.6 - u, 0.6, 7.2 - u], [0.4, -3.4, -8], 50));
  }
  return {
    reopen: true,
    tick(dt) {
      if (!CC) return 'done'; if (!booted) { DAY(E); boot(); } t += dt;
      const riding = CC.state().mode; // הנסיעה נקטעה מבחוץ (טעינה, תקלה): חוזרים לאותו מקום
      if (mode !== 'go' && mode !== 'board' && mode !== 'land' && mode !== 'bye' && riding === 'idle') { if (mode === 'down' && dist(E.pos(), CC.stations().bottom) < 60) { land(); } else { const z = mode; aboard(z === 'ride' ? START : STOP, () => { if (z === 'ride') ride(); else if (z === 'down') D.quiet = false; else { D.rate = 0; D.cam = z !== 'roof' && z !== 'fall'; if (z === 'up') climb(true); } }); } }
      if (D && mode !== 'go' && mode !== 'land') { // הקרון תלוי: מטוטלת מרוסנת, והרוח דוחפת אותה הצידה
        for (const a of ['z', 'x']) { const f = a === 'z' ? gust * (0.16 + 0.07 * Math.sin(t * 3.1)) : gust * 0.03 * Math.sin(t * 2.3); vel[a] += (-2.6 * (sway[a] - f) - 0.75 * vel[a]) * dt; sway[a] = clamp(sway[a] + vel[a] * dt, -0.34, 0.34); }
      }
      const p = CC.pose();
      if (mode === 'go') { st.req = E.pos().vid && dist(E.pos(), plat) < 24 ? { foot: true } : null; }
      else if (mode === 'ride') { if (p && p.d >= STOP - 5) { D.rate = Math.max(0, D.rate - dt * 2.4); if (!D.rate) stop(); } else if (p && t > 60 && !k.busy()) D.rate = 1; }
      else if (mode === 'hatch') T.hint(['F'], 'לעלות בסולם אל הגג');
      else if (mode === 'roof') { place(dt); roof(dt); }
      else if (mode === 'fall') { place(dt); fall.vy -= 9.8 * dt; fall.y += fall.vy * dt * 0.75; fall.a += dt; const o = at(0.3, 0, -1.3 - fall.a * 1.1), g = k.ground(o.x, o.z); br.g.position.set(o.x, Math.max(g, fall.y), o.z); br.g.rotation.z += dt * 2.4; if (fall.a < 2.6) T.hold({ ...shot([4.2, 0.9, 2.2], [0, 0, 0], 52), lx: br.g.position.x, ly: br.g.position.y, lz: br.g.position.z }); }
      else if (mode === 'after') { if (n0) reveal(); D.rate = Math.min(1, D.rate + (D.rate > 0 ? dt * 0.4 : 0)); }
      else if (mode === 'land') { mode = 'bye'; st.phase = 'land'; if (dist(E.pos(), CC.stations().bottom) > 60) { const b = CC.platform('bottom', 9, 6.4); T.stand({ ...b, h: 0 }); } land(); }
      return mode === 'done' ? 'done' : 'hold';
    },
    interact() {
      if (mode === 'go' && !E.pos().vid && dist(E.pos(), plat) < 5) { mode = 'board'; k.lock(true); T.blink(() => { k.lock(false); aboard(START, ride); }); return true; }
      if (mode === 'hatch') { mode = 'up'; k.sound('door'); T.hint([], null); T.blink(() => climb(false)); return true; }
      return false;
    },
    target: () => (mode === 'go' ? { x: plat.x, z: plat.z, radius: E.pos().vid ? 12 : 3, label: 'הרכבל' } : null),
    objective: () => (mode === 'go' ? (dist(E.pos(), plat) < 5 && !E.pos().vid ? 'F — לעלות לקרון' : 'לכו אל הרציף של הרכבל') : mode === 'hatch' ? 'F — לעלות אל הגג' : mode === 'roof' ? (ph === 'lull' ? 'החזק F ומשוך את הענף מהגלגלת' : ph === 'warn' ? 'הרוח חוזרת — תרפה' : 'רוח — להחזיק ולא למשוך') : mode === 'stop' || mode === 'up' ? 'הקרון נעצר באמצע הדרך' : 'יורדים אל העיר'),
    help: () => (mode === 'roof' ? 'מושכים (F) רק כשהרוח נרגעת והפס ירוק. כשהוא צהוב — עוזבים.' : null),
    save: () => { const p = { plat: 0, ride: 1, stop: 2, roof: 2, after: 3, down: 5, land: 4 }[st.phase] || 0; return p ? { p, q: +q.toFixed(2), s: slips } : null; },
    exit() { st.req = undefined; if (pal === 2) k.N.companion({ with: true }); showMeter('branch', null); if (k.N) for (const id of KIDS) k.N.follow(id, null); k.P.puppet(null); if (CC && CC.riding()) CC.abort('mission'); else if (CC) { CC.drive(null); k.P.setHidden(false); } },
    debug: () => ({ mode, ph, q, slips, sway, gust, d: CC && CC.pose() && CC.pose().d, rate: D && D.rate }),
    test: { jump: (d) => CC.setTime(CC.state().simT + d) },
  };
  function land() {
    mode = 'bye'; st.phase = 'land'; D = null; st.stgData = { p: 4 }; if (k.N) for (const id of KIDS) k.N.follow(id, null);
    const p = E.pos(), h = p.heading || 0; C.show('elyakim'); C.show('yoni'); C.park('elyakim', { x: p.x + Math.sin(h) * 1.7 + 0.5, z: p.z - Math.cos(h) * 1.7, h: h + Math.PI }); C.park('yoni', { x: p.x + Math.sin(h) * 1.5 - Math.cos(h) * 0.9, z: p.z - Math.cos(h) * 1.5 - Math.sin(h) * 0.9, h: h + Math.PI - 0.4 });
    k.after(0.8, () => { const g = (k.s.talk || {}).end; const go = () => { C.free(); mode = 'done'; }; if (g) k.dialogue(g.lines, { then: go }); else go(); });
  }
}
void lerp; void smooth;
export const STAGES = { m43_meet: seen(meetStage), m43_ride: seen(rideStage) };

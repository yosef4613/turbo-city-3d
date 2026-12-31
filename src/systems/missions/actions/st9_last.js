// m56 "הציור האחרון" (פרק 9, מכונה 135) — סוף הפרק.
//   m56_print — אצל גוטמן: שלוש משיכות, ושלוש שכבות של צבע · m56_hang — תולים על קיר המוסך (wall_map.js; נשארת שם)
//   m56_tower — לילה, מגדל הרקיע: קצר, ארוך, קצר — וכל מקום שהיינו בו עונה · m56_ducks — בוקר, והברווזים חוזרים צפונה, ומסיעים את אליקים
//   m56_home  — הבית עם הדלת הכחולה, והעיגול הריק
import * as THREE from 'three';
import { mat, box, cyl } from '../jobs/fx.js';
import { tools, seen, crew, pic, dist, clamp, lerp, smooth, headingOf, glow, groundY, rhythm } from './st9_kit.js';
import { inRoom } from './st9_room.js';
import { wallPose, makeWallMap, TILT } from '../wall_map.js';
import { drawMap, sketch, MAP_ASPECT, PICS } from '../../../shared/map9.js';
import { FOUNDER, GATE } from '../../../shared/north8.js';
import { N8, hold, sim, loc } from './st8_world.js';
import * as SHIP from '../../city/rooms/cruise_sail_plan.js';

const PX = -7, PZ = -15.6; // המכונה בדפוס (printhouse.js)
const small = (E) => { try { return E.api('missions').map9.small(); } catch { return new Set(); } }, mapped = (E, m56) => { let d; try { d = E.api('missions').map9.done(); } catch { d = new Set(); } if (m56) d.add('m56'); else d.delete('m56'); return d; };
const daylight = (k, h) => { try { const C = k.E.api('core'), t = C.time ? C.time() : null; C.setTime(h, t && Number.isFinite(t.day) ? t.day + (t.tod > h ? 1 : 0) : undefined); } catch { /* */ } };

// ================= הדפוס =================
function printStage(k) {
  const { E, st } = k, T = tools(k), H = inRoom(k, 'printhouse'); let mode = 'go', C = null, P = null, booted = false, inR = null, sheet = null, n = 0, run = 0, k0 = 0, auto = false;
  const show = () => { // הגיליון: קווים, ואז כחול, ואז הכול
    if (!sheet) { sheet = document.createElement('div'); const c = document.createElement('canvas'); c.width = 760; c.height = Math.round(760 / MAP_ASPECT); drawMap(c.getContext('2d'), c.width, c.height, { done: mapped(E), small: small(E) }); sheet.appendChild(c); c.style.cssText = 'height:100%;display:block'; sheet.style.cssText = 'position:fixed;left:50%;top:13%;height:62vh;transform:translateX(-50%) rotate(-1.2deg);z-index:29;box-shadow:0 22px 70px #000b;pointer-events:none;background:#fbf4e0;overflow:hidden'; (document.querySelector('.tcui') || document.body).appendChild(sheet); }
    const c = sheet.firstChild; c.style.filter = ['grayscale(1) contrast(1.5) brightness(1.5)', 'grayscale(1) contrast(1.4) brightness(1.25)', 'saturate(.45) hue-rotate(150deg)', 'none'][n]; c.style.clipPath = `inset(0 0 ${Math.round((1 - (n === 1 ? k0 : 1)) * 100)}% 0)`; c.style.opacity = n ? 1 : 0;
  };
  H.onEnter((R) => {
    inR = null; const q = (id, name, x, z, yaw) => H.person(id, { char: id, name, room: 'studio', at: [x, z, yaw] }); q('yoni', 'יוני', -1.4, -2.4, -0.3); q('elyakim', 'אליקים', 1.4, -3.0, -0.5); const o = R.people.get('owner'), p = R.people.get('printer'); if (o) { H.P.set('owner', o); o.hold = true; } if (p) p.hold = true;
    H.act({ id: 'm56-press', room: 'press', at: [PX - 4.6, PZ + 1.9], r: 2.4, text: () => ['להדפיס את הקווים', 'להדפיס את הכחול', 'להדפיס את כל השאר'][n] || '', sub: () => `${Math.min(3, n + 1)} מתוך 3`, when: () => mode === 'press' && run <= 0 && n < 3, run: () => { n++; run = 2.6; k0 = 0; R.sfx('ratchet', { volume: 0.4 }); R.sfx('whoosh', { volume: 0.4 }); H.lock(true); H.cam([PX - 7.8, 3.1, PZ + 4.0], [PX - 1.2, 1.0, PZ], 58); show(); } });
    const start = () => { if (H.R !== R) return; if (!H.get('yoni') || !H.get('elyakim')) { k.after(0.3, start); return; } inR = R; if (T.said('open')) { mode = 'press'; H.follow('yoni'); H.follow('elyakim'); return; } T.mark('open');
      H.move(0.2, -3.4, -0.4); H.put('owner', { x: -1.6, z: -5.2, yaw: 2.5 }); H.put('yoni', { x: -0.9, z: -3.2, yaw: 0.2 }); H.put('elyakim', { x: 1.2, z: -3.9, yaw: -0.8 }); H.talk((k.s.talk || {}).open.lines, { who: { client: 'owner' }, then: () => { mode = 'press'; st.phase = 'press'; H.follow('yoni'); H.follow('elyakim'); k.dirty(); } }); mode = 'talk'; };
    k.after(0.4, start);
  });
  return {
    reopen: true, tick(dt) {
      if (!booted) { booted = true; P = pic(k, 'm56'); C = crew(k); void P; void C; if (st.stgData && st.stgData.p) { T.mark('open'); mode = 'press'; auto = true; st.phase = 'press'; } } const p = E.pos(), d = H.RM.door('printhouse');
      if (auto) { H.enter(); if (H.RM.state() !== 'out') auto = false; } if (!H.R) st.req = p.vid && dist(p, d) < 16 ? { foot: true } : null; else st.req = null;
      if (H.R && inR === H.R) { if (H.R.pr) H.R.pr.job = mode === 'press' ? { t: 0, k: 0 } : null; /* הפעולה הרגילה של המכונה (שלט ב-₪30) מחכה */ if (mode === 'talk') k.alive(); if (run > 0) { run -= dt; k0 = clamp(1 - run / 2.6); show(); if (run <= 0) { k.sound('ding'); if (n < 3) { k.after(0.9, () => { if (sheet && run <= 0) sheet.style.display = 'none'; H.cam(null); H.lock(false); }); } else { mode = 'end'; k.after(3.2, () => T.blink(() => { sheet.remove(); sheet = null; H.cam(null); H.lock(false); H.exit(); mode = 'done'; })); } } else if (sheet) sheet.style.display = ''; } }
      return mode === 'done' && !H.R ? 'done' : 'hold';
    },
    target() { if (H.R || mode === 'done') return null; const d = H.RM.door('printhouse'); return { x: d.x, z: d.z, radius: E.pos().vid ? 14 : 3, label: 'הדפוס של גוטמן' }; },
    objective: () => (H.R ? (mode === 'press' ? 'מאחורי הזכוכית: שלוש משיכות במכונה הגדולה' : 'הדפוס של גוטמן') : 'סע לדפוס של גוטמן'), help: () => (mode === 'press' ? 'באולם שמאחורי הסטודיו, המכונה הארוכה. F לכל צבע.' : null),
    save: () => (mode === 'press' || mode === 'end' ? { p: 1 } : null), exit() { st.req = undefined; if (sheet) { sheet.remove(); sheet = null; } const R = H.R; if (R) { if (R.pr) R.pr.job = null; for (const id of ['owner', 'printer']) { const q = R.people.get(id); if (q) q.hold = false; } H.exit(); } }, debug: () => ({ mode, n, run, room: H.room }),
  };
}

// ================= הקיר של המוסך =================
function hangStage(k) {
  const { E, st } = k, T = tools(k); let mode = 'go', C = null, W = null, Q = null, a = 0.24, roll = null, held = false, talked = false, booted = false;
  const hands = (on) => { if (on === held) return; held = on; if (on && !roll) { roll = new THREE.Group(); const c = cyl(0.085, 1.5, mat('#f3e7c8', { r: 0.9, m: 0 })); c.rotation.z = Math.PI / 2; c.position.y = 0.09; const b = cyl(0.09, 0.05, mat('#a8322a', { r: 0.6, m: 0 })); b.rotation.z = Math.PI / 2; b.position.y = 0.09; roll.add(c, b); } k.pose(on ? 'carry' : null, { prop: on ? roll : null }); };
  return {
    reopen: true, tick(dt) {
      const p = E.pos(); if (!booted) { booted = true; pic(k, 'm56'); C = crew(k); Q = wallPose((id) => E.api(id)); } const at = Q.at(4.6);
      if (mode === 'go') { hands(!p.vid && k.E.api('city').rooms().state() === 'out'); st.req = p.vid && dist(p, at) < 24 ? { foot: true } : null; if (dist(p, at) < 90 && !k.get('zeev')) { const z = Q.at(3.2, 3.6); k.npc('zeev', { x: z.x, z: z.z, h: Q.h + Math.PI + 0.7 }); }
        if (!p.vid && dist(p, at) < 3.2 && !k.busy()) { hands(false); mode = 'level'; st.req = undefined; k.lock(true); k.cinema(true); const y = Q.at(1.3, 0.9), z = Q.at(3.4, 3.4), e = Q.at(3.6, -2.4), o = Q.at(4.3, -1.3), face = (q, r) => headingOf(r.x - q.x, r.z - q.z); T.stand({ x: y.x, z: y.z, h: Q.h + Math.PI }); C.hide(); k.npc('zeev', { ...z, h: face(z, Q.at(0)) }, { force: true }); k.npc('yoni', { ...e, h: face(e, Q.at(0)) }); k.npc('elyakim', { ...o, h: face(o, Q.at(0)) });
          W = makeWallMap(); W.paint(mapped(E), small(E)); k.add(W.g); k.onDispose(() => W.dispose()); k.sound('paper'); k.pose('reach'); const c = Q.at(10.5, 1.2); T.hold({ x: c.x, y: Q.y0 + 2.6, z: c.z, lx: Q.x, ly: Q.y - 0.4, lz: Q.z, fov: 50 }); k.say((k.s.talk || {}).hang.lines, 'scene', () => { talked = true; }); k.dirty(); } }
      if (W) { W.g.position.set(Q.x, Q.y, Q.z); W.g.rotation.set(0, Q.ry, 0); W.g.rotateZ(a); }
      if (mode === 'level') { k.alive(); a = clamp(a - T.axis('x') * dt * 0.14 + Math.sin(k.t * 1.7) * 0.004 * dt, -0.3, 0.3); const ok = Math.abs(a - TILT) < 0.045; T.topLine(ok ? 'F — מסמר' : 'A / D — לסובב את המפה'); }
      if (mode === 'nail') { a += (TILT - a) * Math.min(1, dt * 4); if (talked && k.t > k.nt) { mode = 'wait'; E.api('missions').setFlag('map9_wall', 1); T.blink(() => { k.pose(null); k.cinema(false); k.lock(false); mode = 'done'; }); } }
      return mode === 'done' ? 'done' : 'hold';
    },
    interact() { if (mode !== 'level') return false; if (Math.abs(a - TILT) >= 0.045) { k.note('עוד קצת. A / D'); return true; } mode = 'nail'; k.nt = k.t + 2.6; k.pose('work'); T.topLine(null); k.sound('clank'); k.after(0.45, () => k.sound('clank')); k.after(0.9, () => k.sound('clank')); return true; },
    target: () => (mode === 'go' && Q ? { x: Q.at(4.6).x, z: Q.at(4.6).z, radius: E.pos().vid ? 14 : 3, label: 'קיר המוסך' } : null), objective: () => (mode === 'go' ? 'הביאו את המפה למוסך הישן, אל הקיר שמול הרחוב' : mode === 'level' ? 'A / D — ליישר, F — לתלות' : 'עקום זה יפה'),
    save: () => null, exit() { st.req = undefined; hands(false); }, debug: () => ({ mode, a, want: TILT }),
  };
}

// ================= מגדל הרקיע: מי שעבר אצלו ילד עם פנס — אומר לילה טוב =================
function towerStage(k) {
  const { E, st } = k, T = tools(k), city = E.api('city'), SK = city.skytower(), I = SK.info(), D = { x: I.x, z: I.z, y: 272.13 }; let mode = 'go', C = null, booted = false, cur = -1, ct = 0, lamps = [], P = null, beat = null, city9 = null;
  const L = (n) => ((k.s.talk || {})[n] || { lines: [] }).lines, at = (x, z, y = 0) => ({ x: D.x + x, y: D.y + y, z: D.z + z });
  const cl = city.clocktower ? city.clocktower().info() : { x: 1935.5, z: 1741, top: 52 }, WH = [880, 1452]; // הגלגל — skytower/layout.js
  // כל אחד עונה: קצר, ארוך, קצר. pts — איפה האור, s — גודל
  const SIG = [
    { x: 541.1, y: 33, z: 1063, fov: 9, s: 70, c: 0xfff0c0, go: () => { try { const q = city.island().light(); q.up && 0; } catch { /* */ } k.sound('whoosh'); } },
    { x: WH[0], y: 38, z: WH[1], fov: 11, s: 20, c: 0xff9ac0, ring: 26, go() { try { SK.wheel().lights = true; } catch { /* */ } k.sound('ding'); } },
    { x: 2160, y: 12, z: 1871, fov: 46, s: 34, c: 0x9fd8ff, ring: 24, flat: true, next: { x: 887, y: 24, z: 2178, fov: 9, s: 46, c: 0xffffff }, go() { try { SK.startShow(0); } catch { /* */ } k.sound('splashBig'); }, go2() { for (const [t, d] of [[0, 0.4], [0.9, 1.3], [2.7, 0.4]]) k.after(t, () => { try { E.api('audio').play('shipHorn', { volume: 0.35, d }); } catch { /* */ } }); } },
    { x: cl.x, y: (cl.floor || 6) + 36, z: cl.z, fov: 15, s: 26, c: 0xffd890, go() { try { city.clocktower().chime(); } catch { k.sound('towerChime'); } } },
  ];
  const on = (t) => { const q = t % 4.2; return (q > 0.35 && q < 0.75) || (q > 1.2 && q < 2.4) || (q > 2.85 && q < 3.25) ? 1 : 0; };
  function light(S, q = S) { for (const l of lamps) l.visible = false; const n = S.ring && q === S ? 12 : 1; while (lamps.length < 12) { const g = glow(0xffffff, 10, 1); k.add(g); lamps.push(g); } for (let i = 0; i < n; i++) { const g = lamps[i], a = (i / n) * Math.PI * 2; g.visible = true; g.material.color.set(q.c); g.userData.s = q.s; g.scale.setScalar(q.s); if (n > 1) { const dx = D.x - q.x, dz = D.z - q.z, m = Math.hypot(dx, dz) || 1; if (S.flat) g.position.set(q.x + Math.cos(a) * S.ring, q.y, q.z + Math.sin(a) * S.ring); else g.position.set(q.x - dz / m * Math.cos(a) * S.ring, q.y + Math.sin(a) * S.ring, q.z + dx / m * Math.cos(a) * S.ring); } else g.position.set(q.x, q.y, q.z); } }
  function look(q, hard = true) { const dx = q.x - D.x, dz = q.z - D.z, m = Math.hypot(dx, dz) || 1, c = { x: D.x + dx / m * 11.2, y: D.y + 1.9, z: D.z + dz / m * 11.2 }; k.P.cameraCut({ ...c, lx: q.x, ly: q.y, lz: q.z, fov: q.fov, duration: 1, then: 'hold', hard }); }
  function cityLights() { // כל העיר, כל אחד בקצב שלו
    const N = 170, geo = new THREE.BufferGeometry(), p = new Float32Array(N * 3), c = new Float32Array(N * 3), ph = []; let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < N; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.3, R = 260 + r() * r() * 1700, x = D.x + Math.sin(a) * R, z = D.z - Math.cos(a) * R; let y = 6; try { y = E.api('world').heightAt(x, z); } catch { /* */ } p.set([x, Math.max(2, y) + 14 + r() * 26, z], i * 3); const q = [[1, 0.85, 0.5], [1, 0.95, 0.8], [0.7, 0.9, 1], [1, 0.7, 0.55]][i % 4]; ph.push([r() * 5, q, 1]); }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); const tex = glow(0xffffff, 1, 1).material.map, m = new THREE.PointsMaterial({ size: 21, sizeAttenuation: false, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), o = new THREE.Points(geo, m); o.frustumCulled = false; k.add(o); k.onDispose(() => { geo.dispose(); m.dispose(); });
    let t = 0; city9 = (dt) => { t += dt; for (let i = 0; i < N; i++) { const b = t > ph[i][0] * 0.7 ? on(t + ph[i][0]) : 0; for (let j = 0; j < 3; j++) c[i * 3 + j] = ph[i][1][j] * b; } geo.attributes.color.needsUpdate = true; };
  }
  // הזרוע הדרום־מערבית של הקומה: d — מהמרכז אל הזכוכית, s — ימינה
  const YAW = -2.144, w = (d, s) => [Math.sin(YAW) * d + Math.cos(YAW) * s, -Math.cos(YAW) * d + Math.sin(YAW) * s], W = [w(8.9, -0.1), w(9.4, 0.85), w(8.9, 1.9), w(9.0, -1.2)]; // יוסף, אליקים, יוני, שמעון — מעבר לעציץ שבאמצע הזרוע
  function up() {
    daylight(k, 20.6); try { E.api('world').setWeather && E.api('world').setWeather('clear'); } catch { /* */ } C.hide(); SHIP.berth(400, true); SK.enter('deck'); mode = 'lift';
  }
  function deck() {
    mode = 'talk'; st.phase = 'deck'; SK.in().walkTo(...W[0], YAW); const put = (id, q, h) => { const a = at(q[0], q[1]); k.npc(id, { x: a.x, y: a.y, z: a.z, h }, { force: true }); }; put('elyakim', W[1], YAW - 0.2); put('yoni', W[2], YAW - 0.4); put('shimon', W[3], YAW + 0.3);
    const cam = (d, s, y, d2, s2, ly, fov) => { const a = at(...w(d, s), y), b = at(...w(d2, s2), ly); return { x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov }; }, back = cam(5.9, 3.4, 1.9, 10, -0.2, 1.4, 58), side = cam(11.0, -2.6, 1.6, 8.8, 0.5, 1.35, 56);
    k.D = { back, side }; k.lock(true); k.cinema(true); k.P.cameraCut({ ...back, duration: 1, then: 'hold', hard: true });
    k.after(1.2, () => k.dialogue(L('tower'), { shots: { 'm56.09': side, 'm56.10': 'hold', 'm56.11': back }, cine: false, lock: false, holdCam: true, then: () => { mode = 'send'; k.pose('look'); k.P.cameraCut({ ...back, duration: 1, then: 'hold', hard: true }); beat = rhythm(k, T, { label: 'הפנס של אליקים', color: '#ffd35a', press: (long) => { flash.visible = true; void long; }, release: () => { flash.visible = false; }, done: () => { flash.visible = false; k.pose(null); k.after(1.6, answers); mode = 'answer'; } }); } }));
    const f = at(...w(10.0, 0.9), 1.2); const flash = glow(0xfff0c0, 2.6, 0.95); flash.position.set(f.x, f.y, f.z); flash.visible = false; k.add(flash);
  }
  function answers() {
    k.after(0.1, () => { cur = 0; ct = 0; begin(0); }); k.dialogue(L('signals'), { cam: false, cine: false, lock: false, onLine(id) { const i = ['m56.12', 'm56.13', 'm56.14', 'm56.15'].indexOf(id); if (i > 0) begin(i); }, then: () => k.after(3.0, all) });
  }
  function begin(i) { cur = i; ct = 0; const S = SIG[i]; look(S); light(S); S.go(); if (S.next) k.after(2.6, () => { if (cur !== i) return; look(S.next); light(S, S.next); S.go2(); ct = 0; }); }
  function all() { cur = -1; for (const l of lamps) l.visible = false; cityLights(); mode = 'all'; const wide = { x: D.x - 900, y: 40, z: D.z - 60, fov: 62 }; look(wide); k.after(4.6, () => k.dialogue(L('all'), { shots: { 'm56.16': k.D.back, 'm56.17': 'hold' }, cine: false, lock: false, holdCam: true, then: () => { look(wide); k.after(4.8, () => T.blink(() => { k.cinema(false); k.lock(false); k.P.cameraCut(null); SK.exit({ quiet: true }); mode = 'out'; }, 700)); } })); }
  return {
    reopen: true, tick(dt) {
      const p = E.pos(), s = SK.sill(); if (!booted) { booted = true; P = pic(k, 'm56'); void P; C = crew(k, { on: ['elyakim', 'yoni', 'shimon'] }); if (st.stgData && st.stgData.p) { k.after(0.6, up); mode = 'lift0'; } }
      if (mode === 'go') { st.req = p.vid && dist(p, s) < 60 && p.kmh < 30 ? { foot: true } : null; if (SK.inside() && SK.in()) { mode = 'lift1'; k.lock(true); T.blink(() => { SK.exit(); k.lock(false); k.after(0.3, up); }); } }
      if (mode === 'lift' && SK.inside() && SK.in().floor() === 'deck') deck();
      if (beat && mode === 'send') beat(dt); if (mode === 'send' || mode === 'answer' || mode === 'all' || mode === 'talk') k.alive();
      ct += dt; const b = on(ct); for (const l of lamps) if (l.visible) l.material.opacity = lerp(l.material.opacity, b, Math.min(1, dt * 14)); if (city9) city9(dt);
      return mode === 'out' && !SK.inside() ? 'done' : 'hold';
    },
    interact() { const s = SK.sill(); if (mode === 'go' && !E.pos().vid && dist(E.pos(), s) < 6) { mode = 'lift0'; k.lock(true); T.blink(() => { k.lock(false); up(); }); return true; } return false; },
    target: () => (mode === 'go' ? { x: SK.sill().x, z: SK.sill().z, radius: E.pos().vid ? 22 : 4, label: 'מגדל הרקיע' } : null), objective: () => (mode === 'go' ? (!E.pos().vid && dist(E.pos(), SK.sill()) < 6 ? 'F — לעלות למרפסת' : 'סע למגדל הרקיע. מרדכי ביקש') : mode === 'send' ? 'קצר, ארוך, קצר' : 'לילה טוב, טורבו סיטי'),
    save: () => (st.phase === 'deck' ? { p: 1 } : null), exit() { st.req = undefined; if (SK.inside()) SK.exit(); }, debug: () => ({ mode, cur, beat: beat ? beat.state() : null, inside: SK.inside() }),
  };
}

// ================= בוקר: הברווזים, והדרך צפונה =================
function flock(k, from, to, sec) {
  const N = 15, body = new THREE.CapsuleGeometry(0.16, 0.5, 3, 8).rotateX(Math.PI / 2), head = new THREE.CapsuleGeometry(0.075, 0.26, 3, 8).rotateX(Math.PI / 2 + 0.12).translate(0, 0.05, -0.62), wing = new THREE.ShapeGeometry(new THREE.Shape([[0.06, -0.18], [0.42, -0.13], [0.95, 0.1], [0.5, 0.1], [0.06, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2), M1 = new THREE.MeshStandardMaterial({ color: 0x6b5138, roughness: 0.9 }), M2 = new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.7 }), M3 = new THREE.MeshStandardMaterial({ color: 0x8a7252, roughness: 0.9, side: THREE.DoubleSide }), G = new THREE.Group(), B = [];
  for (let i = 0; i < N; i++) { const g = new THREE.Group(), a = new THREE.Mesh(body, M1), b = new THREE.Mesh(head, M2), l = new THREE.Mesh(wing, M3), r = new THREE.Mesh(wing, M3); r.scale.x = -1; g.add(a, b, l, r); const s = i % 2 ? 1 : -1, n = Math.ceil(i / 2); g.position.set(s * n * 2.0, Math.sin(i * 3.1) * 0.35, n * 1.8); g.scale.setScalar(2.1); G.add(g); B.push({ g, l, r, p: i * 0.7 }); g.traverse((o) => { o.castShadow = false; }); }
  k.add(G); k.onDispose(() => { for (const o of [body, head, wing, M1, M2, M3]) o.dispose(); }); let t = 0; G.rotation.y = Math.atan2(-(to.x - from.x), -(to.z - from.z));
  k.onFrame((dt) => { t += dt; const u = t / sec; G.visible = u < 1.15; G.position.set(lerp(from.x, to.x, u), lerp(from.y, to.y, u) + Math.sin(t * 0.8) * 0.4, lerp(from.z, to.z, u)); for (const q of B) { const f = Math.sin(t * 11 + q.p) * 0.62 + 0.1; q.l.rotation.z = f; q.r.rotation.z = -f; } }); return { at: () => G.position };
}
function ducksStage(k) {
  const { E, st } = k, T = tools(k); let mode = 'start', C = null, F = null, eye = null, d0 = null, booted = false, W = null; const END = loc(FOUNDER, 1.2, FOUNDER.d / 2 + 4.2);
  function morning() {
    daylight(k, 7.2); const Q = wallPose((id) => E.api(id)), me = Q.at(6.4, 0.6), at = (d, s, h) => ({ ...Q.at(d, s), h }); C.hide(); T.stand({ x: me.x, z: me.z, h: Q.h + Math.PI }); k.npc('elyakim', at(5.6, -0.9, Q.h + Math.PI + 0.2)); k.npc('yoni', at(5.9, 2.0, Q.h + Math.PI - 0.2)); k.npc('shimon', at(7.4, -1.6, Q.h + Math.PI)); k.lock(true); k.cinema(true);
    const c = Q.at(12.5, 1.0), y = Q.y0, up = { x: c.x, y: y + 1.5, z: c.z, lx: Q.at(3).x, ly: y + 5.6, lz: Q.at(3).z - 5, fov: 60 }, near = { ...up, y: y + 1.9, ly: y + 1.9, lz: Q.at(3).z, fov: 46 }; k.P.cameraCut({ ...near, duration: 1, then: 'hold', hard: true });
    k.after(2.2, () => { const a = Q.at(9, -34), b = Q.at(4, 60); F = flock(k, { x: b.x + 2, y: y + 12, z: 2185 + 70 }, { x: a.x - 6, y: y + 22, z: 2185 - 130 }, 17); eye = up; k.P.cameraCut({ ...up, duration: 1, then: 'hold' }); k.dialogue((k.s.talk || {}).ducks.lines, { cam: false, cine: false, lock: false, then: () => k.after(2.4, () => T.blink(() => { k.P.cameraCut(null); k.cinema(false); k.lock(false); C.show('elyakim'); C.show('yoni'); C.show('shimon'); mode = 'drive'; st.phase = 'drive'; k.dirty(); })) }); });
  }
  return {
    reopen: true, tick(dt) {
      const p = E.pos(); if (!booted) { booted = true; pic(k, 'm56'); C = crew(k, { on: ['elyakim', 'yoni', 'shimon'] }); if (st.stgData && st.stgData.p) { mode = 'drive'; st.phase = 'drive'; } else { mode = 'wait'; k.lock(true); T.fade(true, 1); k.after(0.4, () => { k.lock(false); if (E.pos().vid) k.P.exit(true); morning(); k.after(0.3, () => T.fade(false, 700)); }); } }
      if (F && mode === 'wait') { const q = F.at(); k.alive(); if (eye) { for (const [a, b] of [['lx', q.x], ['ly', q.y - 1.5], ['lz', q.z]]) eye[a] = lerp(eye[a], b, Math.min(1, dt * 1.6)); k.P.cameraMove(eye.x, eye.y, eye.z, eye.lx, eye.ly, eye.lz, eye.fov); } } /* המצלמה אחרי הלהקה */
      if (mode === 'drive') { if (p.vid && !d0) d0 = { x: p.x, z: p.z }; if (d0 && dist(p, d0) > 380 && !k.busy()) T.say('drive'); if (dist(p, GATE) < 380) { if (!W) W = N8.get(); if (W && W.held !== k) W = hold(k); if (W && !N8.ready()) sim(0); }
        st.req = p.vid && dist(p, END) < 26 && p.kmh < 30 ? { foot: true } : null; if (!p.vid && dist(p, END) < 5 && N8.ready() && !k.busy()) return 'done'; }
      return 'hold';
    },
    target: () => (mode === 'drive' ? { x: END.x, z: END.z, radius: E.pos().vid ? 20 : 4, label: 'הבית עם הדלת הכחולה' } : null), objective: () => (mode === 'drive' ? 'הסיעו את אליקים הביתה, לכפר הנשר' : 'הברווזים'), save: () => (mode === 'drive' ? { p: 1 } : null), exit() { st.req = undefined; }, debug: () => ({ mode }),
  };
}

// ================= העיגול =================
function homeStage(k) {
  const { E, st } = k, T = tools(k), H = FOUNDER, L = (r, f) => loc(H, r, f); let mode = 'go', W = null, P = null, c = null, tx = null, u = 0, drawOn = false, lamp = null, own = [];
  const S = { x: -1.55, w: 1.02 }; // המפה הקטנה, על הקיר שמשמאל לדלת
  function paint(q) { // המפה, והעיגול הריק שמתמלא
    const g = c.getContext('2d'); drawMap(g, c.width, c.height, { done: mapped(E), small: small(E) }); if (q <= 0) { tx.needsUpdate = true; return; } }
  function circle(q) { const g = c.getContext('2d'), s = c.width * 0.30, x = c.width * 0.62, y = c.height * 0.03; g.save(); g.fillStyle = '#fbf4e0'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 7); g.fill(); g.beginPath(); g.rect(x, y + s * (1 - q), s, s * q); g.clip(); sketch(g, 'm56', x, y, s, { color: true }); g.restore(); g.save(); g.strokeStyle = '#3b3026'; g.lineWidth = s * 0.012; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.4, 0, 7); g.stroke(); g.restore(); tx.needsUpdate = true; }
  function build() {
    c = document.createElement('canvas'); c.width = 700; c.height = Math.round(700 / MAP_ASPECT); tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const h = S.w / MAP_ASPECT, geo = new THREE.PlaneGeometry(S.w, h), m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.16 }), g = new THREE.Group(), w = mat('#7a5230', { r: 0.8, m: 0 }); own = [tx, geo, m]; g.add(new THREE.Mesh(geo, m)); for (const s of [-1, 1]) { const a = box(0.05, h + 0.1, 0.05, w), b = box(S.w + 0.1, 0.05, 0.05, w); a.position.x = s * (S.w / 2 + 0.025); b.position.y = s * (h / 2 + 0.025); a.castShadow = b.castShadow = false; g.add(a, b); }
    const q = L(S.x, H.d / 2 + 0.16), y = (H.y ?? groundY(E, q.x, q.z)) + 1.62; g.position.set(q.x, y, q.z); g.rotation.y = Math.PI - H.a; k.add(g); k.onDispose(() => { for (const o of own) o.dispose(); }); paint(0); circle(0); S.y = y;
    lamp = glow(0xffd070, 0.9, 0); const z = L(S.x - 0.275, H.d / 2 + 0.24); lamp.position.set(z.x, y + h / 2 - (0.03 * h + 0.15 * S.w), z.z); k.add(lamp);
    for (const [r, u, s, o] of [[-0.4, 2.55, 1.5, 0.75], [-0.4, 2.5, 5.5, 0.2], [S.x, 2.6, 3.2, 0.22]]) { const b = glow(0xffb050, s, o), p = L(r, H.d / 2 + 0.45); b.position.set(p.x, y - 1.62 + u, p.z); k.add(b); } // פנס מעל הדלת
  }
  function talk() {
    mode = 'talk'; const y = S.y - 1.62, at = (r, f, h) => ({ ...L(r, f), h }); T.stand({ ...L(-0.2, H.d / 2 + 2.5), h: H.a + Math.PI - 0.5 }); k.npc('elyakim', at(S.x + 0.75, H.d / 2 + 1.0, H.a + Math.PI - 0.7)); k.npc('yoni', at(S.x - 0.95, H.d / 2 + 1.35, H.a + Math.PI + 0.6)); k.npc('shimon', at(S.x - 1.0, H.d / 2 + 2.6, H.a + Math.PI + 0.35));
    const v = (a, b, fov) => { const p = L(a[0], H.d / 2 + a[1]), q = L(b[0], H.d / 2 + b[1]); return { x: p.x, y: y + a[2], z: p.z, lx: q.x, ly: y + b[2], lz: q.z, fov }; }, wide = v([2.6, 4.9, 1.75], [S.x + 0.5, 0.6, 1.3], 48), close = v([S.x + 0.02, 1.35, 1.98], [S.x + 0.1, 0.1, 1.94], 40), all = v([1.2, 9.5, 2.3], [S.x + 0.8, 0, 1.6], 50), t = k.s.talk;
    k.warmFaces(true); k.lightYosef(true); k.dialogue([...t.house.lines, ...t.reveal.lines, ...t.end.lines], { wide, shots: { 'm56.23': 'wide', 'm56.26': close, 'm56.27': 'hold', 'm56.28': wide, 'm56.29': close, 'm56.33': all }, onLine(id) { if (id === 'm56.25') { drawOn = true; } if (id === 'm56.26') P.show(false); if (id === 'm56.27') P.color(); if (id === 'm56.33') k.sound('towerChime'); }, then: () => k.after(1.5, () => { P.gone(); k.linger('m56_home', L(0, H.d / 2 + 2), 70, { tick: (dt) => { if (W && W.held === k) sim(dt); } }); mode = 'done'; }) }); // נשארים ליד הדלת עד שיוסף מתרחק
  }
  return {
    reopen: true, tick(dt) {
      if (!P) P = pic(k, 'm56'); W = W && W.held === k ? W : N8.get() ? hold(k) : null; if (W && !N8.ready()) sim(0); if (!N8.ready()) return 'hold'; sim(dt); const p = E.pos(); const h = E.tod(); if (mode === 'go') { void h; st.req = p.vid ? { foot: true } : null; if (p.vid) return 'hold'; if (dist(p, L(0, H.d / 2 + 3)) > 14) return 'hold'; mode = 'wait'; k.lock(true); T.blink(() => { daylight(k, 18.25); build(); talk(); k.lock(true); }); /* נשארו עד הערב */ }
      if (drawOn && u < 1) { u = Math.min(1, u + dt / 6.5); paint(1); circle(smooth(u)); lamp.material.opacity = 0.55 * smooth((u - 0.5) * 2); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => (mode === 'go' ? { ...L(0, H.d / 2 + 3), radius: 5, label: 'הבית עם הדלת הכחולה' } : null), objective: () => (mode === 'go' ? 'לך אל הבית הקטן, עם הדלת הכחולה' : 'העיגול הריק'), save: () => null, exit() { st.req = undefined; }, debug: () => ({ mode, u }),
  };
}
void PICS; void box;
export const STAGES = { m56_print: seen(printStage), m56_hang: seen(hangStage), m56_tower: seen(towerStage), m56_ducks: seen(ducksStage), m56_home: seen(homeStage) };

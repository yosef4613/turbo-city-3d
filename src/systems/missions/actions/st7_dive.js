// m34 "מה ששמר הים" (r9): יוסף צולל בעצמו אל "הנשר" וקושר את הארגז, לפני הכננת (m34_lift).
//   m34_tie — על הסירה מקבלים חליפה, קופצים, שוחים דרך הפתח שבסיפון אל בטן האונייה, וקושרים שתי רצועות: אחת מכל צד. ואז שתי משיכות בחבל.
// שני הצוללנים של גדעון מאירים את הדרך. בלי כישלון: נגמר האוויר — עולים, נושמים, וממשיכים מאיפה שהיינו.
// העולם שמתחת למים, השחייה וההתנגשויות — כמו ב-m20 (ch4_wreck.js, ch4_dive.js). החליפה — של הצלילה החופשית (sealife/dive/gear.js).
import * as THREE from 'three';
import { clamp, headingOf, wrap, fx, fz } from './ch56_kit.js';
import { START, DIVE_LAYER, WRECK, SHIP_M, seaTick, createSpray, scoped, onBoat, noYoni } from './ch4_wreck.js';
import { interior, puppetAt } from './ch4_dive.js';
import { KEY, REAL, showMeter, sfx } from './ch34_kit.js';
import { mat, box, cyl } from '../jobs/fx.js';
import { tools, glow, shaft, lerp, smooth, seen } from './st7_kit.js';
import { AT, HEAD, getBoat, crew, diveOf, makeCrate } from './st7_lift.js';

const AIR = 90, TIE = 2.2, BOX = [0.15, 1.24, 1.5], HATCH = [0, 5.2, -1.1]; // במידות האונייה: הארגז עומד על רצפת המחסן, לכיוון הירכתיים
const SIDE = [[-1.32, 0], [1.32, 0]]; // לאן שוחים כדי לקשור: משמאל ומימין לארגז
const BUDDY = [{ id: 'm34_diver1', at: [2.5, 6.3, -2.6], look: HATCH }, { id: 'm34_diver2', at: [0.75, 1.26, 4.0], look: BOX }];

function tieStage(k) {
  const { E, M, st, P } = k, T = tools(k), c = {}, S = {}, q = new THREE.Vector3(), q2 = new THREE.Vector3();
  let mode = 'start', booted = false, vid = null, D = null, spray = null, crate = null, under = false, p = null, yaw = 0, vf = 0, vy = 0, tr = 0, pitch = 0, air = AIR, gasp = 0, breaths = 0, tm = 0, cp = null, help = 0, auto = false, near = -1, tug = 0, tugT = 0, moved = 0, gear = null, h0 = 0;
  const pst = { inside: false }, done = [false, false], prog = [0, 0], straps = [], lamps = [];
  const down = (a) => !!(E.input && E.input.down && E.input.down(a));
  const ship = (v, out = q) => D.toDive(v[0], v[1], v[2], out);

  function boot() {
    booted = true; noYoni(E, M); D = diveOf(k); D.buildAll(); vid = getBoat(k); spray = scoped(E, M, 'spray', () => createSpray(E));
    const d = st.stgData; if (d) { done[0] = !!d.a; done[1] = !!d.b; prog[0] = done[0] ? 1 : 0; prog[1] = done[1] ? 1 : 0; }
    k.lock(true); k.cinema(true); T.fade(true, 1); k.V.teleport(vid, { x: AT.x, z: AT.z, heading: HEAD }); k.V.setControls(vid, { brake: 1 });
    if (E.pos().vid !== vid) { if (E.pos().vid) k.P.exit(true); k.P.enter(vid, true); }
    crew(k, vid);
    mode = 'talk'; st.phase = 'talk'; k.after(0.3, () => T.fade(false, 500));
    if (d) { dress(); T.mark('gear'); k.after(0.2, () => T.blink(dive)); } else T.say('gear', () => { mode = 'dress'; tm = 0; T.fade(true, 260); k.after(0.35, dress); }); // לובשים במסך שחור, אחרי שגדעון אמר
  }
  const GEAR = import('../../sealife/dive/gear.js');
  GEAR.catch(() => null);
  // החליפה, המסכה, הבלון והסנפירים. נטענים לבד; אם לא הספיקו — צוללים בלעדיהם
  function dress() {
    GEAR.then(async (G) => {
      if (k.dead || gear) return; await P.costume(G.SUIT); if (k.dead) { P.costume(null); return; }
      gear = G.diverParts(); gear.layer(DIVE_LAYER); P.wearParts(gear.parts);
    }).catch(() => null).then(() => { c.dressed = true; });
  }
  // לצוללנים של גדעון — אותו ציוד בדיוק, על העצמות שלהם
  function kit(id) {
    GEAR.then((G) => {
      const r = !k.dead && k.group().parent && k.group().parent.getObjectByName('npc-' + id); if (!r) return; const w = G.diverParts(); for (const [n, o] of Object.entries(w.parts)) { const b = r.getObjectByName(n); if (b) { b.add(o); o.layers.set(DIVE_LAYER); } } k.onDispose(() => w.dispose());
    }).catch(() => null);
  }
  function undress() { if (gear) { P.wearParts(null); gear.dispose(); gear = null; } P.costume && P.costume(null); }

  // ---------- מה שיש למטה ----------
  const flat = (o) => o.traverse((x) => { x.layers.set(DIVE_LAYER); if (x.isMesh) x.castShadow = x.receiveShadow = false; });
  function build() {
    crate = makeCrate(); crate.open(0); crate.g.scale.setScalar(1.05); ship(BOX, crate.g.position); crate.g.rotation.setFromRotationMatrix(SHIP_M); crate.g.rotateY(0.3); D.root.add(crate.g); k.onDispose(() => crate.dispose());
    const web = mat('#d9772b', { r: 0.8, m: 0 }), ir = mat('#c9ced2', { r: 0.35, m: 0.7 });
    for (const s of [-1, 1]) { // רצועה שמקיפה את הארגז, ואבזם; מתהדקת לפי ההתקדמות
      const g = new THREE.Group(), x = s * 0.36; for (const [w, h, d, y, z] of [[0.13, 0.03, 1.5, 1.02, 0], [0.13, 1.0, 0.03, 0.5, 0.74], [0.13, 1.0, 0.03, 0.5, -0.74]]) { const b = box(w, h, d, web); b.position.set(x, y, z); g.add(b); }
      const bk = box(0.2, 0.06, 0.16, ir); bk.position.set(x, 1.05, 0.25); g.add(bk); const up = cyl(0.02, 0.62, ir, 6); up.position.set(x * 0.5, 1.28, 0); up.rotation.z = s * 0.62; g.add(up); g.visible = false; crate.g.add(g); straps.push(g);
    }
    flat(crate.g);
    for (const b of BUDDY) { // הצוללנים: דמות, פנס ביד ואלומה
      const a = ship(b.at, new THREE.Vector3()), l = ship(b.look, new THREE.Vector3()), h = headingOf(l.x - a.x, l.z - a.z), hand = new THREE.Vector3(a.x + fx(h) * 0.5, a.y + 1.15, a.z + fz(h) * 0.5);
      const g = glow(0xfff0c0, 0.5, 0.9), s = shaft(0xffe9b0, 0.09); s.userData.set(hand, l, 0.8); g.position.copy(hand); for (const o of [g, s]) { o.layers.set(DIVE_LAYER); D.root.add(o); k.onDispose(() => { o.removeFromParent(); for (const x of o.userData.own || []) x.dispose(); }); }
      lamps.push({ a, h, g, s, l, hand });
      k.npc(b.id, { x: WRECK.x + a.x, z: WRECK.z + a.z, y: a.y, h }, { look: { height: 1.76, build: { width: 1, belly: 0.1, shoulders: 1.05 }, skin: '#d8a47f', hair: { style: 'short', color: '#241c16' }, outfit: { top: 'overalls', main: '#1d2b36', trousers: '#1d2b36', shirt: '#1d2b36', trim: '#e8b22c', shoes: '#10181e' } } }); kit(b.id);
      if (k.N) k.N.follow(b.id, () => ({ x: WRECK.x + a.x, z: WRECK.z + a.z, y: a.y + 0.07 * Math.sin(k.t * 1.3 + a.x), heading: h, state: 'stand' }));
    }
  }
  const people = (n) => { const R = k.group().parent; for (const b of BUDDY) { const r = R && R.getObjectByName('npc-' + b.id); if (r) r.traverse((x) => x.layers.set(n)); } };
  function dive() { // למטה
    if (!crate) build(); under = true; interior(E, D, true, S);
    p = { x: START.x, y: START.y, z: START.z }; yaw = headingOf(-START.x * 0.7, 21); vf = 0.6; vy = -0.6; air = AIR; cp = null; pst.inside = pst.neck = false; help = 0;
    mode = 'swim'; st.phase = 'swim'; P.setAction('swim'); T.fade(false, 500); k.dirty(); k.after(1.5, () => T.say('down'));
  }
  function surface() { if (!under) return; under = false; interior(E, D, false, S); REAL.showBar(null); showMeter('air', null); P.cameraCut(null); P.puppet(null); P.setAction(null); }

  // ---------- שוחים ----------
  const goal = () => { const i = done[0] ? 1 : 0; return !pst.inside ? HATCH : [BOX[0] + SIDE[i][0], BOX[1] + 0.85, BOX[2]]; };
  function swim(dt) {
    const W = down, fast = W('boost'), all = done[0] && done[1];
    help += dt; if (W('up')) moved += dt;
    const busy = near >= 0 && !all && (W('action') || auto);
    // עזרה אחרי 40 שנ' (או אחרי שהאוויר נגמר פעם אחת): החבל מוביל לאט אל היעד
    const over = help - (breaths ? 14 : 40);
    if (over > 0 && near < 0 && !all) { if (!c.led) { c.led = true; k.note('החבל מוביל אותך אל הארגז'); } ship(goal()); if (!pst.inside && Math.hypot(p.x - q.x, p.z - q.z) < 1.2) ship([0, 3.4, -1.3]); const L = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1, v = clamp(over / 20) * 2.2 * dt / L; p.x += (q.x - p.x) * v; p.y += (q.y - p.y) * v; p.z += (q.z - p.z) * v; if (over > 25 || over > 8) yaw = wrap(yaw + clamp(wrap(headingOf(q.x - p.x, q.z - p.z) - yaw), -dt, dt)); }
    if (over > 25 && near >= 0) auto = true;
    const turn = (W('right') ? 1 : 0) - (W('left') ? 1 : 0), fw = (W('up') ? 1 : 0) - (W('down') ? 0.5 : 0), hold = busy || all;
    tr = lerp(tr, hold ? 0 : turn, 1 - Math.exp(-6 * dt)); yaw = wrap(yaw + tr * 1.75 * dt);
    vf = lerp(vf, hold ? 0 : fw * (fast ? 3.9 : 2.5), 1 - Math.exp(-2.6 * dt)); vy = lerp(vy, hold ? 0 : W('handbrake') ? (fast ? 2.9 : 2.1) : W('up') ? -1.25 : pst.inside ? -0.35 : -0.7, 1 - Math.exp(-2.4 * dt));
    const y0 = p.y; p.x += fx(yaw) * vf * dt; p.z += fz(yaw) * vf * dt; p.y += vy * dt; D.collide(p, 0.45, pst);
    // הארגז עצמו: לא שוחים דרכו
    const b = crate.g.position, dx = p.x - b.x, dz = p.z - b.z, L = Math.hypot(dx, dz) || 1; if (p.y < b.y + 1.55 && L < 1.12) { p.x = b.x + dx / L * 1.12; p.z = b.z + dz / L * 1.12; }
    if (!c.fish && Math.hypot(p.x - ship(HATCH).x, p.y - q.y, p.z - q.z) < 4.6) { c.fish = true; sfx(E, 'splashSmall', 0.4); }
    if (pst.inside && !c.in) { c.in = true; T.say('in'); }
    // איזה צד קרוב
    let n = -1, bd = 1.45; for (let i = 0; i < 2; i++) if (!done[i]) { ship([BOX[0] + SIDE[i][0], BOX[1] + 0.75, BOX[2]], q2); const d = Math.hypot(p.x - q2.x, (p.y - q2.y) * 0.7, p.z - q2.z); if (d < bd) { bd = d; n = i; } }
    if (n !== near) { near = n; auto = false; if (n < 0) REAL.showBar(null); k.dirty(); }
    if (near >= 0) {
      const i = near;
      if (busy) {
        prog[i] = Math.min(1, prog[i] + dt / TIE); ship([BOX[0] + SIDE[i][0], BOX[1] + 0.8, BOX[2]], q2); const e = 1 - Math.exp(-3 * dt); p.x = lerp(p.x, q2.x, e); p.y = lerp(p.y, q2.y, e); p.z = lerp(p.z, q2.z, e); yaw = wrap(yaw + clamp(wrap(headingOf(b.x - p.x, b.z - p.z) - yaw), -3 * dt, 3 * dt));
        REAL.showBar({ label: i ? 'קושר את הרצועה השנייה…' : 'קושר רצועה…', k: prog[i], hint: auto ? '' : `החזק ${KEY()}` });
        if ((c.tk = (c.tk || 0) - dt) <= 0) { c.tk = 0.5; sfx(E, 'click', 0.4); }
        if (prog[i] >= 1) tied(i);
      } else if (prog[i] > 0) REAL.showBar({ label: 'הרצועה עוד לא קשורה', k: prog[i], hint: `החזק ${KEY()} כדי להמשיך` });
    }
    if (busy) auto = auto || !W('action');
    straps.forEach((g, i) => { g.visible = prog[i] > 0.05; g.scale.set(1, lerp(1.14, 1, prog[i]), lerp(1.12, 1, prog[i])); });
    if (all) { tugT += dt; if (tug >= 2) { if (tugT > 1.1) finish(); } else if (tugT > 14) pull(); }
    // אוויר
    air = p.y > -0.75 ? Math.min(AIR, air + 45 * dt) : air - dt;
    if (air <= 0 && !gasp) { gasp = 0.001; T.fade(true, 350); }
    if (gasp) { gasp += dt; if (gasp > 0.7 && gasp < 5) { gasp = 10; breaths++; p.x = START.x; p.y = -0.6; p.z = START.z; pst.inside = pst.neck = false; yaw = headingOf(-p.x * 0.7, 21); air = AIR; cp = null; help = 0; T.fade(false, 500); k.note('נשמת. עכשיו שוב למטה'); } if (gasp > 11) gasp = 0; }
    const a = clamp(air / AIR); showMeter('air', { label: 'אוויר', k: a, color: a < 0.25 ? '#e5533d' : a < 0.5 ? '#f2b33a' : '#5cc8f0', hint: all ? '' : near >= 0 ? `${KEY()} — החזק: קשור` : moved < 1.2 ? 'W — צלול קדימה' : !pst.inside ? 'A/D — פנייה' : a < 0.25 ? 'נגמר האוויר? עולים, נושמים וחוזרים' : '' });
    const v = (p.y - y0) / Math.max(dt, 1e-3); if (hold) { P.setAction(tugT > 0 && tugT < 0.5 && tug ? 'pull' : 'work'); pitch = lerp(pitch, 0.1, 0.1); } else { P.setAction('swim'); pitch = lerp(pitch, clamp(Math.atan2(v, Math.max(0.9, Math.abs(vf))) * 0.85, -0.95, 0.95), 1 - Math.exp(-4 * dt)); }
    puppetAt(E, { x: WRECK.x + p.x, y: p.y, z: WRECK.z + p.z }, yaw, pitch, DIVE_LAYER);
    world(dt); look(dt, hold);
  }
  function tied(i) { done[i] = true; near = -1; auto = false; help = 0; c.led = false; REAL.showBar(null); sfx(E, 'pickup', 0.6); REAL.act(M, k.s, E, 'tie', null); T.say(done[0] && done[1] ? 'both' : 'one'); if (done[0] && done[1]) { tug = 0; tugT = 0; st.phase = 'tug'; } cp = null; k.dirty(); }
  function pull() { if (tug >= 2) return; tug++; tugT = 0; sfx(E, 'reel', 0.5); c.jerk = 1; k.dirty(); }
  function finish() { if (mode !== 'swim') return; mode = 'out'; st.phase = 'out'; T.blink(() => { surface(); mode = 'end'; }); }
  function world(dt) {
    c.jerk = Math.max(0, (c.jerk || 0) - dt * 2.5); const b = crate.g.position, all = done[0] && done[1], silt = (near >= 0 && prog[near] > 0.3) || all ? 0.12 : 0;
    const hk = all ? { x: b.x + 0.1 * c.jerk, y: b.y + 1.5 + 0.12 * c.jerk, z: b.z } : { x: p.x + fx(yaw) * 0.25, y: p.y - 0.42, z: p.z + fz(yaw) * 0.25 };
    D.tick(dt, p, { silt, lift: 1, burst: !!c.fish, hookAt: hk, eye: cp, mouth: { x: p.x + fx(yaw) * 0.85, y: p.y + 0.25, z: p.z + fz(yaw) * 0.85 } });
    if ((c.pl = (c.pl || 0) - dt) <= 0) { c.pl = 1; people(DIVE_LAYER); }
    lamps.forEach((o, i) => { o.g.material.opacity = 0.75 + 0.2 * Math.sin(k.t * 2 + i); });
  }
  // המצלמה: מאחורי הצולל; כשקושרים — מהצד, רואים את הידיים ואת הארגז
  function look(dt, hold) {
    const ins = pst.inside && !pst.neck, put = (a, l, fov) => P.cameraCut({ x: WRECK.x + a.x, y: a.y, z: WRECK.z + a.z, lx: WRECK.x + l.x, ly: l.y, lz: WRECK.z + l.z, fov, duration: 1e6, then: 'hold' });
    const b = crate.g.position; let a, l, r = ins ? 7 : 4.2, fov = 64;
    if (hold && ins) { const h = headingOf(b.x - p.x, b.z - p.z), mx = (p.x + b.x) / 2, mz = (p.z + b.z) / 2; let best = null; for (const s of [1, -1]) { const w = { x: mx + Math.cos(h) * 2.8 * s - fx(h) * 0.6, y: b.y + 1.6, z: mz + Math.sin(h) * 2.8 * s - fz(h) * 0.6 }; D.collide(w, 0.25, { inside: true }); const d = Math.hypot(w.x - mx, w.z - mz); if (!best || d > best.d + 0.2) best = { ...w, d }; } a = best; l = { x: mx, y: b.y + 0.85, z: mz }; r = 3.5; fov = 60; } else {
      const d = ins ? 2.6 : 4.1, up = ins ? 0.75 : 1.0 - clamp(pitch, -0.8, 0.5) * 1.5, sd = ins ? 0.85 : 0; a = { x: p.x - fx(yaw) * d - Math.cos(yaw) * sd, y: p.y + up, z: p.z - fz(yaw) * d - Math.sin(yaw) * sd }; D.collide(a, 0.28, { inside: ins }); const ah = ins ? 0.6 : 1.3; l = { x: p.x + fx(yaw) * ah, y: p.y + 0.1 + clamp(pitch, -0.6, 0.6) * 0.8, z: p.z + fz(yaw) * ah };
    }
    if (!cp) cp = { x: a.x, y: a.y, z: a.z, l: { ...l } }; const e = 1 - Math.exp(-r * dt), e2 = 1 - Math.exp(-7 * dt); for (const o of ['x', 'y', 'z']) { cp[o] = lerp(cp[o], a[o], e); cp.l[o] = lerp(cp.l[o], l[o], e2); } put(cp, cp.l, fov);
  }
  // הקפיצה מהסירה: דופן שמאל, קשת קצרה ונתז
  function jump(dt) {
    tm += dt; const a = onBoat(E, vid, 0.95, 1.05, 0.4), h = h0, r = clamp((tm - 0.45) / 0.75), x = a.x + fx(h) * 3.1 * r, z = a.z + fz(h) * 3.1 * r, y = r <= 0 ? a.y : a.y + 1.5 * Math.sin(Math.min(1, r * 1.12) * Math.PI) * (1 - r * 0.35) - r * (a.y + 1.5);
    P.setAction(r > 0.25 ? 'swim' : 'inspect'); if (y > -1.1) puppetAt(E, { x, y: y + 0.95, z }, h, r > 0.3 ? -0.55 * smooth((r - 0.3) / 0.5) : 0, 0); else P.puppet({ x, y: -9, z, heading: h, visible: false });
    T.hold({ x: a.x + fx(h) * 5.4 - fz(h) * 4.6, y: 1.7, z: a.z + fz(h) * 5.4 + fx(h) * 4.6, lx: a.x + fx(h) * 1.3, ly: 1.35, lz: a.z + fz(h) * 1.3, fov: 50 });
    if (!c.sp && r > 0 && y < 0.1) { c.sp = true; spray.burst(x, 0.1, z, 40, 1.25); k.sound('splash'); }
    if (tm > 1.65 && !c.fd) { c.fd = true; T.fade(true, 260); } if (tm > 2.05) dive();
  }
  const onDeck = (a, l, fov) => { const w = onBoat(E, vid, ...a), t = onBoat(E, vid, ...l); T.hold({ x: w.x, y: w.y, z: w.z, lx: t.x, ly: t.y, lz: t.z, fov }); };
  return {
    tick(dt) {
      if (!booted) boot();
      if ((c.sea = (c.sea ?? 1) + dt) > 0.5) { c.sea = 0; seaTick(E.api); } spray.tick(dt); if ((c.al = (c.al || 0) + dt) > 4) { c.al = 0; k.alive(); }
      if (mode === 'dress' && (tm += dt) > 0.6 && (c.dressed || tm > 2.2)) { mode = 'ready'; tm = 0; st.phase = 'ready'; T.fade(false, 400); k.dirty(); }
      if (mode === 'talk' || mode === 'dress' || mode === 'ready') { onDeck([-2.9, 2.6, -3.4], [0.1, 1.75, 0.7], 46); if (mode === 'ready' && (tm += dt) > 25) leap(); }
      if (mode === 'jump') jump(dt); else if (mode === 'swim' || (mode === 'out' && under)) { if (mode === 'swim') swim(dt); else { world(dt); look(dt, true); } }
      return mode === 'end' ? 'done' : 'hold';
    },
    interact() { if (mode === 'ready') { leap(); return true; } if (mode !== 'swim') return false; if (done[0] && done[1]) { pull(); return true; } if (near >= 0) { if (!down('action')) auto = true; return true; } return false; },
    target: () => null,
    objective: () => { const f = KEY(); return mode === 'ready' ? `${f} — קפוץ למים` : mode === 'jump' ? 'קח אוויר…' : mode !== 'swim' ? 'הקשב לנחום' : done[0] && done[1] ? (tug >= 2 ? 'הם מושכים!' : `${f} — משוך בחבל (${tug}/2)`) : near >= 0 ? (prog[near] > 0 && (down('action') || auto) ? `קושר… ${Math.round(prog[near] * 100)}%` : `${f} — החזק: קשור את הרצועה`) : pst.inside ? (done[0] || done[1] ? 'שחה אל הצד השני של הארגז' : 'שחה אל הארגז, מהצד') : 'צלול דרך הפתח שבסיפון, אחרי האור'; },
    save: () => (mode === 'talk' || mode === 'start' || mode === 'dress' || mode === 'ready' ? null : { a: done[0] ? 1 : 0, b: done[1] ? 1 : 0 }),
    load(d) { if (!booted) return; for (const [i, v] of [d.a, d.b].entries()) { done[i] = !!v; prog[i] = v ? 1 : 0; } T.mark('gear'); if (mode === 'talk' || mode === 'dress' || mode === 'ready') { dress(); T.blink(dive); } },
    exit() { surface(); undress(); people(0); P.puppet(null); P.setAction(null); P.cameraCut(null); try { E.api('ui').cine(false); } catch { /* */ } if (k.N) for (const id of ['nahum', 'gideon', ...BUDDY.map((b) => b.id)]) k.N.follow(id, null); },
    debug: () => ({ mode, p: p && { ...p }, yaw, inside: pst.inside, near, done: done.slice(), prog: prog.slice(), tug, air, goal: D && mode === 'swim' ? (() => { const g = ship(goal()); return { x: g.x, y: g.y, z: g.z }; })() : null, solve: () => { if (mode === 'ready') leap(); else if (mode === 'swim') { for (let i = 0; i < 2; i++) if (!done[i]) { prog[i] = 1; tied(i); } tug = 2; tugT = 0; } } }),
  };
  function leap() { if (mode !== 'ready') return; mode = 'jump'; st.phase = 'jump'; tm = 0; h0 = k.vehicle(vid).heading + Math.PI / 2; k.dirty(); }
}

export const STAGES = { m34_tie: seen(tieStage) };


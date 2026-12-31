// m52 "הנשר שבמים" (פרק 9, מכונה 134): נשר אבן ש"כוכב הצפון" הביאה לכיכר ולא הגיע.
//   m52_meet   — נחום במרינה · m52_dive — מפליגים אל השונית, צוללים, קושרים ארבע כריות הרמה, ומנפחים אותן כך שהנשר יישאר ישר עד למעלה.
//   m52_fly    — מסוק וחבל ארוך, מעל הים והעיר, והנחה מדויקת על הכן: גם המקום וגם הכיוון, צפונה.
//   m52_square — הכיכר. הנשר עצמו עומד שם לתמיד (ch8_square.js, דגל eagle_square).
// בלי כישלון: נגמר האוויר — עולים, נושמים וחוזרים. הנשר נטה — בועות בורחות והוא מחכה. המסוק נפגע — ממשיכים באוויר מאותו מקום.
// הים שמתחת למים הוא העולם של הצלילה החופשית (sealife/dive/world.js): אותה שונית ואותה אונייה.
import * as THREE from 'three';
import { mat } from '../jobs/fx.js';
import { KEY, REAL, showMeter, sfx } from './ch34_kit.js';
import { onBoat, noYoni, seaTick, createSpray, scoped } from './ch4_wreck.js';
import { getBoat, crew as deck } from './st7_lift.js';
import { puppetAt } from './ch4_dive.js';
import { makeEagle, SQUARE, EH, topY } from './eagle_stone.js';
import { holdSquare } from './ch8_square.js';
import { tools, seen, crew, pic, dist, smooth, lerp, glow, pool, groundY, headingOf, wrap, fx, fz, DAY } from './st9_kit.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v); // זה של fx.js בלי ברירות מחדל

const MEET = { x: 943, z: 1197 }, SEA0 = { x: 722, z: 1912 }, STOP = { x: 700, z: 2050 }, LAYER = 15, AIR = 95, TIE = 1.5;

// ================= נחום =================
function meetStage(k) {
  const { E, s } = k; let mode = 'go', C = null, P = null;
  return {
    reopen: true, enter() { DAY(E, 7, 15.5, 9.5); C = crew(k); k.npc('nahum', { x: MEET.x - 1.6, z: MEET.z - 1.2, h: 2.2 }, { keep: true }); },
    tick() {
      const p = E.pos(); k.st.req = p.vid && dist(p, MEET) < 40 ? { foot: true } : null;
      if (mode === 'go' && !p.vid && dist(p, MEET) < 5) { mode = 'talk'; P = pic(k, 'm52'); C.park('elyakim', { x: MEET.x + 0.2, z: MEET.z - 2.4, h: Math.PI - 0.5 }); C.park('yoni', { x: MEET.x + 1.7, z: MEET.z - 1.8, h: Math.PI + 0.5 }); const y = groundY(E, MEET.x, MEET.z); k.dialogue(s.lines, { wide: { x: MEET.x + 3.6, y: y + 2, z: MEET.z + 4.4, lx: MEET.x - 0.4, ly: y + 1.1, lz: MEET.z - 1.4, fov: 46 }, then: () => { mode = 'end'; } }); }
      if (mode === 'end') { P.gone(); C.free(); return 'done'; } return 'hold';
    },
    target: () => (mode === 'go' ? { x: MEET.x, z: MEET.z, radius: E.pos().vid ? 22 : 3.5, label: 'נחום' } : null), objective: () => (mode === 'go' ? (E.pos().vid ? 'סע אל נחום, במרינה' : 'לך אל נחום, ליד המים') : 'הקשב לנחום'),
    exit() { k.st.req = undefined; }, debug: () => ({ mode }),
  };
}

// ---------- כרית הרמה: צהובה, תפוחה לפי האוויר, עם רצועה. ראשית — נקודת החיבור ----------
function makeBag() {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(0.5, 14, 10), m = new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.55 }), b = new THREE.Mesh(geo, m), band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 18), mat('#d8432f', { r: 0.7, m: 0 })), rg = new THREE.CylinderGeometry(0.018, 0.018, 1, 5), rope = new THREE.Mesh(rg, mat('#23272b', { r: 0.8, m: 0 })); band.rotation.x = Math.PI / 2; b.add(band); g.add(b, rope); let q = 0.12;
  return { g, set(v) { q = v; const w = 0.32 + 0.62 * v, h = 0.62 + 0.75 * v; b.scale.set(w, h, w); b.position.y = 0.75 + h * 0.45; rope.scale.set(1, 0.8, 1); rope.position.y = 0.4; }, get q() { return q; }, dispose() { g.removeFromParent(); geo.dispose(); m.dispose(); rg.dispose(); band.geometry.dispose(); } };
}
// פלס עגול: הנקודה צריכה להישאר באמצע
function gauge() {
  const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:24%;bottom:22%;transform:translateX(-50%);z-index:31;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#bfe07a 0 22%,#7fb24a 23% 46%,#d9a13a 47% 70%,#b9482f 71%);border:4px solid #2c2418;box-shadow:0 4px 14px #0008;pointer-events:none;opacity:.94'; const b = document.createElement('b'); b.style.cssText = 'position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#ffffffaa 50%,#ffffff55);border:1px solid #fff'; e.appendChild(b); document.body.appendChild(e);
  return { set(x, y) { const r = Math.hypot(x, y), k = r > 1 ? 1 / r : 1; b.style.transform = `translate(${x * k * 46}px,${y * k * 46}px)`; }, off() { e.remove(); } };
}
const TIES = [{ n: 'הראש', p: [0, 2.2, -0.55], s: [0, -1.45] }, { n: 'הזנב', p: [0, 1.2, 0.72], s: [0, 1.6] }, { n: 'כנף שמאל', p: [-0.66, 1.75, 0.05], s: [-1.6, 0] }, { n: 'כנף ימין', p: [0.66, 1.75, 0.05], s: [1.6, 0] }]; // נקודת החיבור בנשר, ומאיזה צד שוחים (x,z)

const KID = [['elyakim', -0.55, 1.35, 0.25], ['yoni', 0.5, 1.75, -0.2]]; // עומדים מאחור ב"דולפין", ליד המעקה
// ================= הצלילה =================
function diveStage(k) {
  const { E, M, V, st, P } = k, T = tools(k), c = {}; let mode = 'start', vid = null, W = null, dayK = 1, spray = null, under = false, p = null, yaw = 0, vf = 0, vy = 0, tr = 0, pitch = 0, air = AIR, gasp = 0, breaths = 0, t = 0, help = 0, moved = 0, near = -1, auto = false, gear = null, cp = null, h0 = 0, EA = null, eagle = null, holder = null, rig = null, ey = 0, tx = 0, tz = 0, lift = 0, event = 0, evN = 0, gz = null, rep = 0, idle = 0, spill = 0, top = null;
  const tied = [0, 0, 0, 0], prog = [0, 0, 0, 0], bags = [], A = [0, 0, 0, 0], D3 = { x: 0, y: 0, z: 0 };
  const down = (a) => !!(E.input && E.input.down && E.input.down(a)), go = (m) => { mode = m; t = 0; st.phase = m; k.dirty(); };
  const GEAR = import('../../sealife/dive/gear.js'), WORLDJS = import('../../sealife/dive/world.js'); GEAR.catch(() => null); WORLDJS.catch(() => null);

  function boot() {
    noYoni(E, M); DAY(E, 7, 16, 10); vid = getBoat(k); spray = scoped(E, M, 'spray', () => createSpray(E)); const d = st.stgData || {}; for (let i = 0; i < 4; i++) { tied[i] = d.b && d.b[i] ? 1 : 0; prog[i] = tied[i]; }
    const far = !d.m && !d.b; T.fade(true, 1); V.teleport(vid, far ? { x: SEA0.x, z: SEA0.z, heading: headingOf(STOP.x - SEA0.x, STOP.z - SEA0.z) } : { x: STOP.x, z: STOP.z, heading: 0.4 }); if (E.pos().vid !== vid) { if (E.pos().vid) P.exit(true); P.enter(vid, true); }
    deck(k, vid, { only: 'nahum' }); kids(); WORLDJS.then((m) => { if (!k.dead) { W = m.createDiveWorld({ api: E.api }); W.low = true; c.mod = m; } }).catch(() => null);
    k.after(0.4, () => T.fade(false, 500)); if (far) go('sail'); else { go('wait'); c.resume = !!d.b; }
  }
  const isSea = (v) => { const g = V.get(v), q = g && V.spec && V.spec(g.type); return !!(q && q.kind === 'boat'); };
  const kids = () => { if (k.N) KID.forEach(([id, lx, lz, lh]) => { if (k.get(id) && c['k' + id]) return; c['k' + id] = true; const q = E.pos(); k.npc(id, { x: q.x, z: q.z, h: 0 }, { keep: true }); k.N.follow(id, () => ({ vid, lx, ly: 1.02, lz, lh, stand: true })); }); }; // "החבר לדרך" יוצא רגע אחרי שהתחלנו, ולוקח איתו את יוני
  function dress() { GEAR.then(async (G) => { if (k.dead || gear) return; await P.costume(G.SUIT); if (k.dead) { P.costume(null); return; } gear = G.diverParts(); gear.layer(LAYER); P.wearParts(gear.parts); }).catch(() => null).then(() => { c.dressed = true; }); }
  function undress() { if (gear) { P.wearParts(null); gear.dispose(); gear = null; } if (P.costume) P.costume(null); }

  // ---------- מתחת למים ----------
  function layer(on) {
    const R = E.api('render'), cam = R.camera(), sc = R.scene();
    if (on) { W.root.visible = true; R.setInterior(LAYER); c.near = cam.near; cam.near = 0.12; cam.updateProjectionMatrix(); const prev = sc.onBeforeRender; c.live = true; c.hook = function hook(...a) { prev.apply(this, a); if (c.live && this.fog) { this.fog.color.set('#1c86a6').multiplyScalar(0.2 + 0.8 * dayK); this.fog.density = 0.026; } }; c.prev = prev; c.sc = sc; sc.onBeforeRender = c.hook; } else if (c.live) { c.live = false; W.root.visible = false; R.setInterior(0); cam.near = c.near; cam.updateProjectionMatrix(); if (c.sc.onBeforeRender === c.hook) c.sc.onBeforeRender = c.prev; }
  }
  function build() {
    if (EA) return; while (W.left()) W.step(); E.api('render').add(W.root); W.place(STOP.x, STOP.z + 4, { day: 1, taken: new Set(), parts: new Set(['wheel', 'bell', 'compass', 'lantern', 'anchor', 'plate']) }); for (const it of W.items.slice()) W.take(it);
    // הנשר: ליד השלד, במקום הכי פנוי מסלעים
    const w = c.mod.WRECK_AT; let best = null; for (let i = 0; i < 24; i++) for (const r of [10, 12.5]) { const a = (i / 24) * 6.283, x = w.x + Math.sin(a) * r, z = w.z - Math.cos(a) * r; let m = 9; for (const q of W.rocks) m = Math.min(m, Math.hypot(q.x - x, q.z - z) - q.r); const v = Math.min(m, 4) - Math.hypot(x - STOP.x, z - STOP.z) * 0.03; if (!best || v > best.v) best = { v, x, z }; }
    EA = { x: best.x, z: best.z, y: W.ground(best.x, best.z) }; W.rocks = W.rocks.filter((q) => Math.hypot(q.x - EA.x, q.z - EA.z) > q.r + 2.2);
    eagle = makeEagle(true); holder = new THREE.Group(); holder.add(eagle); holder.rotation.order = 'YXZ'; TIES.forEach((q, i) => { const b = makeBag(); b.g.position.set(...q.p); b.g.visible = !!tied[i]; b.set(0.1); holder.add(b.g); bags.push(b); k.onDispose(() => b.dispose()); }); k.onDispose(() => eagle.userData.dispose());
    W.root.add(holder); rig = glow(0xfff0b0, 3.2, 0.5); W.root.add(rig); k.onDispose(() => { for (const q of rig.userData.own) q.dispose(); }); pose(); holder.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); W.layer(W.root);
    k.onDispose(() => { E.api('render').remove(W.root); }); // הצורות והחומרים משותפים עם הצלילה החופשית — לא משחררים את החומרים
  }
  // הנשר במקום שלו: שוכב על הצד עד שיש מספיק אוויר, ואז תלוי ונוטה
  function pose() { const up = smooth(clamp((A[0] + A[1] + A[2] + A[3]) / 1.7)), lie = 1.32 * (1 - up); holder.position.set(EA.x, EA.y + ey + 0.52 * (1 - up) + 0.05, EA.z); holder.rotation.set(tx * 0.62, 0.5, lie - tz * 0.62); bags.forEach((b, i) => { b.set(0.1 + 0.9 * clamp(A[i])); b.g.rotation.set(-tx * 0.62, 0, -(lie - tz * 0.62)); }); holder.updateMatrixWorld(true); }
  const sideAt = (i) => { const [x, z] = TIES[i].s; holder.localToWorld(V3.set(x, 0, z)); const g = W.ground(V3.x, V3.z); return { x: V3.x, y: Math.max(g + 0.9, EA.y + 1.1), z: V3.z }; }, V3 = new THREE.Vector3();
  function submerge() {
    build(); under = true; layer(true); W.root.visible = true; const a = { x: STOP.x + 1.5, z: STOP.z + 3 }; p = { x: a.x, y: -1.4, z: a.z }; yaw = headingOf(EA.x - p.x, EA.z - p.z) + 0.9; vf = 0.5; vy = -0.5; air = AIR; cp = null; help = 0; P.setAction('swim'); go(tied.every(Boolean) ? 'air' : 'swim'); if (mode === 'air') startAir(); T.fade(false, 500); k.after(1.4, () => T.say('dive'));
  }
  function surface() { if (!under) return; under = false; layer(false); REAL.showBar(null); showMeter('air', null); if (gz) { gz.off(); gz = null; } P.cameraCut(null); P.puppet(null); P.setAction(null); }

  function swim(dt) {
    help += dt; if (down('up')) moved += dt; const busy = near >= 0 && (down('action') || auto), over = help - (breaths ? 14 : 45), nx = next();
    if (over > 0 && near < 0 && nx >= 0) { if (!c.led) { c.led = true; k.note('הבועות מובילות אותך אל הנשר'); } const q = sideAt(nx), L = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1, v = clamp(over / 20) * 2.4 * dt / L; p.x += (q.x - p.x) * v; p.y += (q.y - p.y) * v; p.z += (q.z - p.z) * v; yaw = wrap(yaw + clamp(wrap(headingOf(q.x - p.x, q.z - p.z) - yaw), -dt, dt)); } if (over > 25 && near >= 0) auto = true;
    const turn = (down('right') ? 1 : 0) - (down('left') ? 1 : 0), fast = down('boost'), fw = (down('up') ? 1 : 0) - (down('down') ? 0.5 : 0); tr = lerp(tr, busy ? 0 : turn, 1 - Math.exp(-6 * dt)); yaw = wrap(yaw + tr * 1.75 * dt); vf = lerp(vf, busy ? 0 : fw * (fast ? 4 : 2.6), 1 - Math.exp(-2.6 * dt)); vy = lerp(vy, busy ? 0 : down('handbrake') ? (fast ? 2.9 : 2.1) : down('up') ? -1.3 : -0.6, 1 - Math.exp(-2.4 * dt));
    const y0 = p.y; p.x += fx(yaw) * vf * dt; p.z += fz(yaw) * vf * dt; p.y += vy * dt; W.collide(p, 0.42); { const dx = p.x - EA.x, dz = p.z - EA.z, d = Math.hypot(dx, dz) || 1; if (d < 1.35 && p.y < EA.y + 2) { p.x = EA.x + dx / d * 1.35; p.z = EA.z + dz / d * 1.35; } if (d < 6.5 && !c.found) { c.found = true; T.say('found'); help = 0; k.dirty(); } }
    let n = -1, bd = 1.5; for (let i = 0; i < 4; i++) if (!tied[i]) { const q = sideAt(i), d = Math.hypot(p.x - q.x, (p.y - q.y) * 0.6, p.z - q.z); if (d < bd) { bd = d; n = i; } } if (n !== near && !busy) { near = n; auto = false; if (n < 0) REAL.showBar(null); k.dirty(); }
    if (near >= 0) { const i = near; if (busy) { prog[i] = Math.min(1, prog[i] + dt / TIE); const q = sideAt(i), e = 1 - Math.exp(-3 * dt); p.x = lerp(p.x, q.x, e); p.y = lerp(p.y, q.y, e); p.z = lerp(p.z, q.z, e); yaw = wrap(yaw + clamp(wrap(headingOf(EA.x - p.x, EA.z - p.z) - yaw), -3 * dt, 3 * dt)); REAL.showBar({ label: `קושר כרית: ${TIES[i].n}`, k: prog[i], hint: auto ? '' : `החזק ${KEY()}` }); if (prog[i] >= 1) { tied[i] = 1; bags[i].g.visible = true; near = -1; auto = false; help = 0; c.led = false; REAL.showBar(null); sfx(E, 'pickup', 0.6); st.phase = 'tie' + tied.reduce((a, b) => a + b, 0); k.dirty(); if (tied.every(Boolean)) { go('air'); startAir(); return; } } } else REAL.showBar(prog[i] ? { label: 'הכרית עוד לא קשורה', k: prog[i], hint: `החזק ${KEY()}` } : null); }
    breathe(dt, near >= 0 ? `${KEY()} — החזק: קשור כרית` : moved < 1.2 ? 'W — צלול קדימה · A/D — פנייה' : !c.found ? 'חפש את הנשר ליד האונייה' : `כרית מכל צד · ${tied.reduce((a, b) => a + b, 0)} מתוך 4`); const v = (p.y - y0) / Math.max(dt, 1e-3); P.setAction(busy ? 'work' : 'swim'); pitch = lerp(pitch, busy ? 0.1 : clamp(Math.atan2(v, Math.max(0.9, Math.abs(vf))) * 0.85, -0.95, 0.95), 1 - Math.exp(-4 * dt)); puppetAt(E, p, yaw, pitch, LAYER);
    rig.position.set(EA.x, EA.y + 1.4, EA.z); rig.material.opacity = c.found ? 0 : 0.45 + 0.2 * Math.sin(k.t * 2.4); follow(dt);
  }
  const next = () => { let b = -1, bd = 1e9; for (let i = 0; i < 4; i++) if (!tied[i]) { const q = sideAt(i), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = i; } } return b; };
  function breathe(dt, hint) {
    air = p.y > -0.8 ? Math.min(AIR, air + 45 * dt) : air - dt; if (air <= 0 && !gasp) { gasp = 0.001; T.fade(true, 350); }
    if (gasp) { gasp += dt; if (gasp > 0.7 && gasp < 5) { gasp = 10; breaths++; air = AIR; if (mode === 'swim') { p.x = STOP.x + 1.5; p.y = -1.2; p.z = STOP.z + 3; yaw = headingOf(EA.x - p.x, EA.z - p.z); cp = null; help = 0; } T.fade(false, 500); k.note('נשמת. ממשיכים'); } if (gasp > 11) gasp = 0; }
    const a = clamp(air / AIR); showMeter('air', { label: 'אוויר', k: a, color: a < 0.25 ? '#e5533d' : a < 0.5 ? '#f2b33a' : '#5cc8f0', hint });
  }
  function follow(dt) { const d = 3.9, a = { x: p.x - fx(yaw) * d, y: p.y + 1 - clamp(pitch, -0.8, 0.5) * 1.5, z: p.z - fz(yaw) * d }, l = { x: p.x + fx(yaw) * 1.4, y: p.y + 0.1 + clamp(pitch, -0.6, 0.6) * 0.8, z: p.z + fz(yaw) * 1.4 }; cam(dt, a, l, 66); }
  function cam(dt, a, l, fov, r = 4.4) { const g = W.ground(a.x, a.z) + 0.45; a.y = clamp(a.y, g, -0.25); if (!cp) cp = { ...a, l: { ...l } }; const e = 1 - Math.exp(-r * dt), e2 = 1 - Math.exp(-7 * dt); for (const o of ['x', 'y', 'z']) { cp[o] = lerp(cp[o], a[o], e); cp.l[o] = lerp(cp.l[o], l[o], e2); } P.cameraCut({ x: cp.x, y: cp.y, z: cp.z, lx: cp.l.x, ly: cp.l.y, lz: cp.l.z, fov, duration: 1e6, then: 'hold' }); }

  // ---------- מנפחים. החצים שולחים אוויר לכרית; הנשר עולה רק כשהוא ישר ----------
  function startAir() { gz = gauge(); T.say('lift'); idle = 0; event = 3; evN = 0; if (k.dead) gz.off(); }
  function puff(i, a = 0.2) { A[i] = Math.min(1.25, A[i] + a); sfx(E, 'plop', 0.5); for (let j = 0; j < 5; j++) { bags[i].g.getWorldPosition(V3); W.bubble(V3.x + (j - 2) * 0.08, V3.y + 0.7, V3.z + (j % 2) * 0.1, 0.05 + j * 0.01); } }
  function inflate(dt) {
    const ax = T.axis('x'), ay = T.axis('y'), any = Math.abs(ax) > 0.4 || Math.abs(ay) > 0.4; idle = any ? 0 : idle + dt; rep -= dt;
    if (any && (!c.prev || rep <= 0)) { rep = c.prev ? 0.28 : 0.42; puff(Math.abs(ay) >= Math.abs(ax) ? (ay > 0 ? 0 : 1) : ax < 0 ? 2 : 3); } c.prev = any; const sum = A[0] + A[1] + A[2] + A[3], wx = (A[1] - A[0]) * 1.5, wz = (A[3] - A[2]) * 1.5; // חיובי: הראש למטה / שמאל למטה
    tx = lerp(tx, clamp(wx, -1.3, 1.3), 1 - Math.exp(-2.2 * dt)); tz = lerp(tz, clamp(wz, -1.3, 1.3), 1 - Math.exp(-2.2 * dt)); const tilt = Math.hypot(tx, tz), H = -EA.y - 2.9; // כמה צריך לעלות
    // הזרם מרוקן קצת כרית אחת, וצריך להשלים אותה
    if (ey > 1 && (event -= dt) < 0 && evN < 3 && tilt < 0.4) { evN++; event = 5.5; const i = [2, 0, 3][evN - 1]; A[i] = Math.max(0, A[i] - 0.45); for (let j = 0; j < 9; j++) { bags[i].g.getWorldPosition(V3); W.bubble(V3.x, V3.y + 0.8 + j * 0.1, V3.z, 0.09); } sfx(E, 'splashSmall', 0.4); T.say('tilt', null, 9); }
    if (tilt > 0.95) { spill += dt; if (spill > 0.8) { spill = 0; const i = A.indexOf(Math.max(...A)); A[i] = Math.max(0, A[i] - 0.22); T.say('tilt', null, 9); } } else spill = 0;
    if (idle > 11 && rep < -0.8) { rep = 0; const low = Math.abs(tx) > Math.abs(tz) ? (wx > 0 ? 0 : 1) : wz > 0 ? 2 : 3; if (tilt > 0.25 || sum < 2.6) puff(tilt > 0.25 ? low : A.indexOf(Math.min(...A)), 0.2); } // לא נוגעים במקשים: נחום מנפח מלמעלה
    const want = sum < 1.7 ? 0 : tilt > 0.6 ? -0.25 : clamp((sum - 1.7) * 0.85, 0.12, 1.15); lift = lerp(lift, want, 1 - Math.exp(-1.6 * dt)); ey = Math.max(0, ey + lift * dt); pose(); gz.set(tz / 1.1, -tx / 1.1 * -1);
    const low = tilt < 0.3 ? -1 : Math.abs(tx) > Math.abs(tz) ? (tx > 0 ? 0 : 1) : tz > 0 ? 2 : 3; T.hint(['↑', '↓', '←', '→'], low < 0 ? (sum < 1.7 ? 'נפח את הכריות, קצת בכל צד' : 'הוא עולה ישר. עוד קצת') : `${['↑ — אוויר לראש', '↓ — אוויר לזנב', '← — אוויר לשמאל', '→ — אוויר לימין'][low]}`, ''); breathe(dt * 0.6, '');
    const h = holder.rotation.y, up = Math.min(ey, H), a = { x: EA.x - Math.sin(h) * -5.4, y: EA.y + up + 2.9, z: EA.z + Math.cos(h) * 5.4 }, l = { x: EA.x, y: EA.y + up + 1.7, z: EA.z }; cam(dt, a, l, 58, 3); p = { x: EA.x + Math.cos(h) * 2.7 + Math.sin(h) * 1.2, y: EA.y + up + 1.1, z: EA.z + Math.sin(h) * 2.7 + Math.cos(h) * 1.2 }; yaw = headingOf(EA.x - p.x, EA.z - p.z); P.setAction('work'); puppetAt(E, p, yaw, 0.05, LAYER); rig.material.opacity = 0;
    if ((c.sv = (c.sv || 0) + dt) > 3) { c.sv = 0; if (ey > H) go('pop'); } if (ey >= H && mode === 'air') { go('pop'); }
  }
  // ---------- למעלה: הנשר פורץ מהמים ----------
  function pop() {
    T.hint([], null); showMeter('air', null); if (gz) { gz.off(); gz = null; } T.blink(() => {
      surface(); undress(); const q = onBoat(E, vid, 4.6, 0, -1.2); top = new THREE.Group(); const e = makeEagle(true); top.add(e); TIES.forEach((r) => { const b = makeBag(); b.set(1); b.g.position.set(r.p[0] * 1.5, 1.15, r.p[2] * 1.5); top.add(b.g); k.onDispose(() => b.dispose()); }); k.onDispose(() => e.userData.dispose()); top.position.set(q.x, -4, q.z); top.rotation.y = -k.vehicle(vid).heading - 1.9; k.add(top); c.top = q; go('up');
    });
  }
  function rise(dt) {
    const q = c.top, u = clamp(t / 1.3), y = -4 + 3.05 * smooth(u) + (u >= 1 ? 0.28 * Math.sin((t - 1.3) * 3) * Math.exp(-(t - 1.3) * 0.9) + 0.06 * Math.sin(t * 1.4) : 0); top.position.y = y; top.rotation.z = 0.06 * Math.sin(t * 1.1); if (u > 0.45 && !c.sp) { c.sp = true; spray.burst(q.x, 0.1, q.z, 70, 1.8); k.sound('splash'); T.say('surface'); }
    const a = onBoat(E, vid, 8.8, 2.4, -7.2), b = onBoat(E, vid, 2.6, 1.3, -0.4); T.hold({ x: a.x, y: 2.7, z: a.z, lx: b.x, ly: 1.35, lz: b.z, fov: 50 }); if (t > 5.2 && !k.busy()) go('done');
  }
  function jump(dt) { void dt; const a = onBoat(E, vid, 0.95, 1.05, 0.4), h = h0, r = clamp((t - 0.45) / 0.75), x = a.x + fx(h) * 3.1 * r, z = a.z + fz(h) * 3.1 * r, y = r <= 0 ? a.y : a.y + 1.5 * Math.sin(Math.min(1, r * 1.12) * Math.PI) * (1 - r * 0.35) - r * (a.y + 1.5); P.setAction(r > 0.25 ? 'swim' : 'inspect'); if (y > -1.1) puppetAt(E, { x, y: y + 0.95, z }, h, r > 0.3 ? -0.55 * smooth((r - 0.3) / 0.5) : 0, 0); else P.puppet({ x, y: -9, z, heading: h, visible: false }); T.hold({ x: a.x + fx(h) * 5.4 - fz(h) * 4.6, y: 1.8, z: a.z + fz(h) * 5.4 + fx(h) * 4.6, lx: a.x + fx(h) * 1.3, ly: 1.35, lz: a.z + fz(h) * 1.3, fov: 50 }); if (!c.js && r > 0 && y < 0.1) { c.js = true; spray.burst(x, 0.1, z, 40, 1.25); k.sound('splash'); } if (t > 1.65 && !c.fd) { c.fd = true; T.fade(true, 260); } if (t > 2.05 && W) submerge(); }
  const leap = () => { h0 = k.vehicle(vid).heading + Math.PI / 2; go('jump'); };
  return {
    reopen: true, // אחרי טעינה יוסף בסירה (לא שולחים אותו אל המזח) או ברגל (לא שולחים אותו לחפש סירה): הבמה מושיבה אותו בעצמה
    enter() { Object.defineProperty(st, 'req', { configurable: true, enumerable: true, get: () => (mode === 'start' && !(E.pos().vid && isSea(E.pos().vid)) ? null : { boat: true }) }); },
    tick(dt) {
      if (mode === 'start') boot(); t += dt; if (mode === 'done') return 'done'; const q = E.pos(); if ((c.al = (c.al || 0) + dt) > 4) { c.al = 0; k.alive(); } if ((c.sea = (c.sea ?? 1) + dt) > 0.5) { c.sea = 0; if (!under) { seaTick(E.api); kids(); } } spray.tick(dt);
      if (under) { D3.x = p ? p.x : 0; D3.y = p ? p.y : 0; D3.z = p ? p.z : 0; const sd = E.api('render').sunDirection && E.api('render').sunDirection(); dayK = clamp(((sd ? sd.y : 0.7) + 0.06) * 3.2, 0, 1); W.tick(dt, k.t, D3, dayK); W.sprites(dt, k.t, D3); if ((c.bb = (c.bb || 0) - dt) <= 0 && p) { c.bb = 0.5; W.bubble(p.x + fx(yaw) * 0.5, p.y + 0.25, p.z + fz(yaw) * 0.5, 0.07); } }
      if (mode === 'sail') { if (W && W.left() && t > 1) W.step(); if (q.vid === vid && dist(q, STOP) < 16 && (q.kmh < 12 || dist(q, STOP) < 6)) { V.setControls(vid, { brake: 1 }); go('wait'); } else if (!q.vid && t > 3) { P.enter(vid, true); t = 0; } }
      if (mode === 'wait') { V.setControls(vid, { brake: 1 }); if (!c.lock) { c.lock = true; k.lock(true); k.cinema(true); T.fade(true, 260); k.after(0.35, dress); t = 0; } if (W && W.left()) for (let i = 0; i < 3 && W.left(); i++) W.step(); const a = onBoat(E, vid, -2.9, 2.6, -3.4), b = onBoat(E, vid, 0.1, 1.75, 0.7); T.hold({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: 46 }); if (t > 0.7 && (c.dressed || t > 2.4) && W) { T.fade(false, 400); go('ready'); } }
      if (mode === 'ready') { const a = onBoat(E, vid, -2.9, 2.6, -3.4), b = onBoat(E, vid, 0.1, 1.75, 0.7); T.hold({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: 46 }); if (t > (c.resume ? 0.6 : 22)) leap(); }
      if (mode === 'jump') jump(dt); else if (mode === 'swim') swim(dt); else if (mode === 'air') inflate(dt); else if (mode === 'pop' && !c.pop) { c.pop = true; pop(); } else if (mode === 'up') rise(dt); if (mode === 'pop' && under) cam(dt, { ...cp }, cp.l, 58);
      return 'hold';
    },
    interact() { if (mode === 'ready') { leap(); return true; } if (mode === 'swim' && near >= 0) { if (!down('action')) auto = true; return true; } return false; },
    target: () => (mode === 'sail' ? { x: STOP.x, z: STOP.z, radius: 12, label: 'השונית' } : null),
    objective: () => (mode === 'sail' ? 'הפלג אל השונית, ועצור מעל "כוכב הצפון"' : mode === 'ready' ? `${KEY()} — קפוץ למים` : mode === 'swim' ? (near >= 0 ? `${KEY()} — החזק: קשור כרית` : !c.found ? 'חפש את הנשר ליד האונייה' : `קשור כרית הרמה מכל צד · ${tied.reduce((a, b) => a + b, 0)} מתוך 4`) : mode === 'air' ? 'נפח את הכריות, והשאר אותו ישר' : mode === 'up' ? 'הוא למעלה!' : 'קח אוויר…'),
    save: () => (mode === 'start' || mode === 'sail' ? null : { m: 1, ...(mode === 'swim' || mode === 'air' || mode === 'pop' ? { b: tied.slice() } : {}) }),
    exit() { surface(); undress(); T.hint([], null); if (gz) gz.off(); delete st.req; if (k.N) for (const id of ['nahum', 'elyakim', 'yoni']) k.N.follow(id, null); P.puppet(null); P.setAction(null); P.cameraCut(null); },
    debug: () => ({ mode, p: p && { ...p }, yaw, near, tied: tied.slice(), found: !!c.found, goal: mode === 'swim' && EA ? sideAt(Math.max(0, next())) : null, A: A.map((a) => +a.toFixed(2)), tx: +tx.toFixed(2), tz: +tz.toFixed(2), ey: +ey.toFixed(2), air, vid, eagle: EA, stop: STOP }),
  };
}

// ================= המסוק =================
const ROPE = 11, FROM = { x: 744, z: 1936 } /* צפונית לגשר שעובר מעל השונית */, TYPE = 'heli_light';
// מדרום־מערב לכיכר הבניינים נמוכים (עד 79 מ'); בקו הישר מהים — מגדלים. הטבעות מראות את הדרך, ומשם מגיעים כמעט צפונה
const GATES = [{ x: 1751, z: 2062, y: 84 }, { x: 1886, z: 1828, y: 96 }];
function flyStage(k) {
  const { E, st, V } = k, T = tools(k), air = V.air; let mode = 'start', vid = null, eagle = null, line = null, ring = null, gates = [], gi = 0, spot = null, top = 0, pin = null, lost = 0, cm = null, swingT = 0, placeT = 0, okT = 0, tw = 0, grip = 0, t = 0, hint = '', C = null;
  const L = { x: 0, y: 0, z: 0, vx: 0, vz: 0, a: 0, r: 0 }, S = () => (vid ? air.state(vid) : null), D0 = headingOf(GATES[0].x - FROM.x, GATES[0].z - FROM.z), say = (id, sec) => { if (!k.busy()) T.say(id, null, sec); };
  function boot() {
    top = topY(E); noYoni(E, k.M); holdSquare(true); DAY(E, 7, 17, 11); try { air.prepare([TYPE]); } catch { /* */ } eagle = makeEagle(); k.add(eagle); k.onDispose(() => eagle.userData.dispose()); C = null;
    line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.8 })); line.userData.free = true; k.add(line); ring = k.add(glow(0xffd98a, 7, 0)); ring.position.set(SQUARE.x, top + 0.5, SQUARE.z); gates = GATES.map((q) => { const g = new THREE.Mesh(new THREE.TorusGeometry(13, 0.55, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8, fog: false })); g.position.set(q.x, q.y, q.z); g.rotation.y = Math.PI / 2 - (Math.atan2(SQUARE.x - q.x, -(SQUARE.z - q.z)) - Math.PI / 2); g.userData.free = true; k.add(g); return g; }); spot = k.add(pool(0xffe2a0, 2.6, 0)); k.onDispose(() => { for (const g of [ring, spot]) for (const q of g.userData.own) q.dispose(); });
    const d = st.stgData; at(d && d.m === 'place' ? 'place' : d && d.m === 'mid' ? 'mid' : 'fly');
  }
  function at(m) { // באוויר, עם הנשר על החבל
    mode = m === 'place' ? 'place' : 'fly'; st.phase = m; cm = null; k.cam(null); lost = 0; placeT = okT = 0; gi = m === 'fly' ? 0 : m === 'mid' ? 1 : 2; const g0 = GATES[m === 'mid' ? 0 : 1], [x, z] = m === 'fly' ? [FROM.x, FROM.z] : m === 'mid' ? [g0.x, g0.z] : [SQUARE.x + 6, SQUARE.z + 38] /* מעל המזרקה: משם הדרך פנויה, בלי מגדל השעון באמצע */, y = m === 'fly' ? 40 : m === 'mid' ? g0.y : top + EH + ROPE + 26, HD = m === 'fly' ? D0 : headingOf(SQUARE.x - x, SQUARE.z - z), q = { x, z, h: HD, y, alt: Math.max(8, y - Math.max(0, groundY(E, x, z))) };
    if (vid && k.vehicle(vid)) { if (E.pos().vid === vid) k.P.exit(true); V.despawn(vid); } T.fade(true, 1); ashore(); st.req = null; vid = air.spawn(TYPE, { x, z, heading: HD, alt: q.alt, y }, { color: '#2f7f9f' }); if (vid) { const v = vid; k.onDispose(() => { if (k.vehicle(v) && E.pos().vid !== v) V.despawn(v); }); }
    k.P.teleport(x + 2.6, z, HD); pin = { at: q, t: 0, up: 0 }; if (vid) air.enter(vid); hang(q); k.dirty();
  }
  function ashore() { // מהסירה באמצע הים לא יורדים: מתחת למסך השחור היא נקשרת למזח של הטיילת
    const b = E.pos().vid; if (!b) return; if (k.P.exit(true) && !E.pos().vid) return; V.teleport(b, { x: 852, z: 1586.4, heading: Math.PI / 2 }); k.P.exit(true); if (E.pos().vid) { V.teleport(b, { x: 868, z: 1650, heading: Math.PI / 2 }); k.P.exit(true); }
  }
  function hang(q) { L.x = q.x; L.z = q.z; L.y = q.y - ROPE - EH; L.vx = L.vz = 0; L.px = undefined; tw = q.h ?? D0; }
  const hook = () => { const s = S(); return { x: s.x, y: s.y + 0.35, z: s.z }; }, floor = (x, z) => (Math.hypot(x - SQUARE.x, z - SQUARE.z) < 1.9 ? top : Math.max(groundY(E, x, z), 0));
  function pend(dt, as) {
    const h = hook(), s = S(), n = Math.max(1, Math.ceil(dt / 0.02)), e = dt / n; for (let i = 0; i < n; i++) { const w = 9.8 / ROPE, c = 0.4 + as * 1.6; L.vx += (-(L.x - h.x) * w - (L.vx - L.hx) * c) * e; L.vz += (-(L.z - h.z) * w - (L.vz - L.hz) * c) * e; L.x += L.vx * e; L.z += L.vz * e; }
    c0(e * n);
    const dx = L.x - h.x, dz = L.z - h.z; let r = Math.hypot(dx, dz); const M = ROPE * 0.86; if (r > M) { L.x = h.x + dx / r * M; L.z = h.z + dz / r * M; L.vx = L.vx * 0.6 + L.hx * 0.4; L.vz = L.vz * 0.6 + L.hz * 0.4; r = M; } const y = h.y - Math.sqrt(ROPE * ROPE - r * r) - EH - 0.05, g = floor(L.x, L.z); L.y = Math.max(y, g); if (y < g) { L.vx *= 0.9; L.vz *= 0.9; } L.a = Math.atan2(r, ROPE); L.r = r; if (L.ox !== undefined) L.v = lerp(L.v || 0, Math.hypot(L.x - L.ox, L.z - L.oz) / Math.max(dt, 1e-3), 0.2); L.ox = L.x; L.oz = L.z; /* המהירות באמת: כשאוחזים בו מלמטה, הדחיפה של החבל לא נספרת */ tw = wrap(tw + clamp(wrap(s.heading - tw), -1.2 * dt, 1.2 * dt)); return h; // הנשר מסתובב אחרי המסוק, קצת באיחור
  }
  // נמוך מעל הכן: האנשים שלמטה תופסים את הנשר ומכוונים אותו למרכז. נשאר לסובב ולהוריד
  function c0(dt) { if (mode !== 'place') return; const x = SQUARE.x - L.x, z = SQUARE.z - L.z, d = Math.hypot(x, z), q = clamp(1 - (d - 2.4) / 1.6) * clamp(1 - (L.y - top - 6) / 4); grip = q; if (q > 0) { L.x += x * q * 2.4 * dt; L.z += z * q * 2.4 * dt; L.vx *= 1 - q * 1.5 * dt; L.vz *= 1 - q * 1.5 * dt; } }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
  function draw(h) { A.set(h.x, h.y, h.z); B.set(L.x, L.y + EH, L.z); const len = A.distanceTo(B) || 1; eagle.position.set(L.x, L.y, L.z); line.position.copy(A).add(B).multiplyScalar(0.5); line.scale.set(1, len, 1); A.sub(B).multiplyScalar(1 / len); line.quaternion.setFromUnitVectors(U, A); eagle.quaternion.setFromUnitVectors(U, A); eagle.rotateY(-tw); const g = floor(L.x, L.z); spot.position.set(L.x, g + 0.12, L.z); spot.material.opacity = clamp(1 - (L.y - g) / 40) * 0.8; }
  function chase(s, dt, near) { const a = near ? 19 : 23, f = near ? 0 : 7; if (!cm) cm = { h: s.heading, y: s.y + 3 }; cm.h += wrap(s.heading - cm.h) * Math.min(1, dt * 2.6); const q = { x: s.x - fx(cm.h) * a, z: s.z - fz(cm.h) * a }; cm.y = lerp(cm.y, Math.max(s.y + (near ? 4.5 : 3), groundY(E, q.x, q.z) + 3), Math.min(1, dt * 4)); T.hold({ x: q.x, y: cm.y, z: q.z, lx: lerp(s.x, L.x, 0.6) + fx(cm.h) * f, ly: lerp(s.y, L.y + 1, near ? 0.62 : 0.5), lz: lerp(s.z, L.z, 0.6) + fz(cm.h) * f, fov: near ? 60 : 64 }); }
  function setDown() { mode = 'set'; st.phase = 'set'; t = 0; showMeter('load', null); T.topLine(null); k.sound('clank'); line.visible = false; eagle.position.set(SQUARE.x, top, SQUARE.z); eagle.rotation.set(0, 0, 0); ring.material.opacity = spot.material.opacity = 0; E.setFlag('eagle_square', true); k.lock(true); const y = top; T.hold({ x: SQUARE.x + 7.6, y: y + 1.5, z: SQUARE.z - 4.4, lx: SQUARE.x, ly: y + 1.2, lz: SQUARE.z, fov: 50 }); k.dirty(); k.after(3.2, () => T.fade(true, 450)); k.after(3.9, () => { mode = 'done'; }); }
  return {
    reopen: true, enter() { st.req = E.pos().vid ? { boat: true } : null; }, // מגיעים מהסירה, באמצע הים: המנוע לא שולח אל המזח
    tick(dt) {
      if (mode === 'start') boot(); t += dt; if (mode === 'done') return 'done'; const s = S(), p = E.pos(); if (mode === 'set') { if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); } if (s) { try { V.setControls(vid, {}); } catch { /* */ } } return 'hold'; }
      if (!s || s.destroyed || (s.water && s.y < 1.2) /* water — יש ים מתחת */) { if ((lost += dt) > (s ? 1.6 : 0.4)) { lost = -4; const m = mode === 'place' ? 'place' : gi ? 'mid' : 'fly'; T.blink(() => { k.note('המסוק תוקן. ממשיכים מאותו מקום'); at(m); }); } return 'hold'; } lost = Math.max(0, lost); const inn = p.vid === vid;
      if (pin) { pin.t += dt; const q = pin.at, inside = inn && (k.vehicle(vid) || {}).driver === 'player'; if (inside) { pin.up++; q.alt = clamp(q.alt + (pin.up > 1 ? clamp(q.y - s.y, -20, 20) * 0.5 : 0), 4, 400); } V.teleport(vid, { x: q.x, z: q.z, heading: q.h, alt: inside ? q.alt : 0 }); hang(q); if (!inn && pin.t > 1.5) { k.P.teleport(s.x + 2.6, s.z, 0); air.enter(vid); pin.t = 0.2; } if (inside && pin.up > 20) { pin = null; T.fade(false, 500); draw(hook()); if (!T.said('fly') && mode === 'fly') k.after(1, () => T.say('fly')); } return 'hold'; }
      L.hx = L.px === undefined ? 0 : clamp((s.x - L.px) / Math.max(dt, 1e-3), -70, 70); L.hz = L.px === undefined ? 0 : clamp((s.z - L.pz) / Math.max(dt, 1e-3), -70, 70); if (Math.abs(L.hx) > 65 || Math.abs(L.hz) > 65) L.hx = L.hz = 0; L.px = s.x; L.pz = s.z; if (!inn) { lost += dt; if (lost > 1.2) { k.P.teleport(s.x + 2.6, s.z, 0); air.enter(vid); lost = 0; } }
      const near = mode === 'place', h = pend(dt, near ? clamp(0.35 + placeT / 60) : 0.05), D = Math.hypot(s.x - SQUARE.x, s.z - SQUARE.z), deg = L.a * 57.3; draw(h); chase(s, dt, near); ring.material.opacity = D < 900 ? 0.6 + 0.3 * Math.sin(k.t * 4) : 0;
      if (mode === 'fly') {
        if (deg > 24) { if ((swingT += dt) > 0.4) say('sway', 22); } else swingT = 0; const G = GATES[gi]; gates.forEach((g, i) => { g.visible = i >= gi; g.material.opacity = i === gi ? 0.65 + 0.25 * Math.sin(k.t * 4) : 0.3; }); if (G && Math.hypot(s.x - G.x, s.z - G.z) < 30 || (G && D < Math.hypot(G.x - SQUARE.x, G.z - SQUARE.z) - 25)) { gi++; k.sound('ding'); st.phase = 'mid'; k.dirty(); }
        showMeter('load', deg < 9 && s.agl >= 30 ? null : { label: 'הנשר מתנדנד', k: clamp(deg / 45), color: deg > 30 ? '#e5533d' : deg > 16 ? '#f2b33a' : '#5cc87a', hint: deg > 24 ? 'S — תאט, ותן לו להירגע' : s.agl < 30 ? 'Shift — תעלה, מעל הגגות' : '' }); if (D < 95) { mode = 'place'; st.phase = 'place'; placeT = 0; for (const g of gates) g.visible = false; T.say('place'); k.dirty(); } return 'hold';
      }
      placeT += dt; const lx = L.x - SQUARE.x, lz = L.z - SQUARE.z, dd = Math.hypot(lx, lz), hh = L.y - top, slow = L.v || 0, tol = 1.25 + Math.min(2.2, placeT / 45), off = wrap(tw) * 57.3, at2 = 9 + Math.min(30, placeT / 4), turned = Math.abs(off) < at2, ok = dd < tol && hh < 1.5 && slow < 1.6 + placeT / 50; ring.material.color.set(dd < tol ? (turned ? 0x8dffb0 : 0x9fd8ff) : 0xffd98a);
      const f = -(lx * fx(s.heading) + lz * fz(s.heading)), r = -(lx * Math.cos(s.heading) + lz * Math.sin(s.heading)), side = off > 0 ? 'שמאלה' : 'ימינה'; if (ok && !turned) say('crooked', 9);
      hint = dd >= tol ? (Math.abs(f) > Math.abs(r) ? `${f > 0 ? 'קדימה' : 'אחורה'} ${Math.abs(f).toFixed(0)} מ׳` : `${r > 0 ? 'ימינה' : 'שמאלה'} ${Math.abs(r).toFixed(0)} מ׳`) : !turned ? `סובב ${side} ${Math.abs(off).toFixed(0)} מעלות, שיסתכל צפונה` : hh > 1.5 ? `רווח — להוריד ${hh.toFixed(0)} מ׳` : 'תחזיק ככה';
      okT = clamp(okT + (ok && turned ? dt / 0.7 : -dt), 0, 1); showMeter('load', { label: turned ? 'מניחים את הנשר' : 'המקור צריך להצביע צפונה', k: dd < tol ? clamp(1 - hh / 16) : clamp(1 - dd / 60) * 0.5, color: dd < tol && turned ? '#5cc87a' : '#f2b33a', hint }); if (D > 240) { mode = 'fly'; k.dirty(); } if (okT >= 1) setDown(); return 'hold';
    },
    target: () => (mode === 'fly' && GATES[gi] ? { x: GATES[gi].x, z: GATES[gi].z, radius: 14, label: 'הטבעת' } : mode === 'fly' || mode === 'place' ? { x: SQUARE.x, z: SQUARE.z, radius: 5, label: 'כיכר העיר' } : null), objective: () => (mode === 'place' ? 'הנח את הנשר על הכן, עם המקור צפונה' : mode === 'set' ? 'הוא עומד' : GATES[gi] ? 'הטס את הנשר דרך הטבעות, מעל הגגות' : 'הטס את הנשר אל כיכר העיר, לאט'),
    save: () => (mode === 'set' || mode === 'start' ? null : { m: st.phase === 'place' ? 'place' : st.phase === 'mid' ? 'mid' : 'fly' }),
    exit() { showMeter('load', null); T.topLine(null); holdSquare(false); if (vid && E.pos().vid === vid) { k.P.exit(true); k.P.teleport(SQUARE.x + 3.2, SQUARE.z - 7.5, Math.PI + 0.4); if (mode === 'done') V.despawn(vid); } },
    debug: () => ({ mode, L: { x: L.x, y: L.y, z: L.z, a: L.a }, s: S(), tw: +(tw * 57.3).toFixed(1), top, gate: GATES[gi] || null, square: SQUARE, ROPE, EH, hint }),
  };
}

// ================= הכיכר =================
function squareStage(k) {
  const { E, s } = k, T = tools(k); let on = false, end = false;
  return {
    tick() {
      if (!on) {
        on = true; k.st.phase = 'show'; if (!E.flag('eagle_square')) E.setFlag('eagle_square', true); DAY(E, 7, 17.5, 11); k.lock(true); k.cinema(true); T.fade(true, 1); if (E.pos().vid) k.P.exit(true); const c = SQUARE, y = groundY(E, c.x, c.z), to = (x, z) => ({ x: c.x + x, z: c.z + z, h: headingOf(-x, -z) });
        T.stand(to(2.6, -6.6)); k.npc('elyakim', to(0.9, -6.2), { keep: true }); k.npc('yoni', to(-0.5, -6.9), { keep: true }); k.npc('shabtai', to(-2.4, -6.3), { keep: true }); const cr = k.crowd(20); for (let i = 0; i < 16; i++) { const a = 0.9 + i * 0.29, r = 8.4 + (i % 3) * 0.9, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x, z - 22.6) > 9 && Math.abs(a - 2) > 0.5 /* המצלמה */) cr.add({ x: c.x + x, z: c.z + z, h: headingOf(-x, -z) }); } cr.face = { x: c.x, z: c.z };
        const P = pic(k, 'm52'), wide = { x: c.x + 8.9, y: y + 2.1, z: c.z - 3.9, lx: c.x, ly: y + 1.95, lz: c.z - 2.5, fov: 52 } /* מהצד: הדוכנים של הפסטיבל עומדים מצפון */, north = { x: c.x - 1.6, y: y + 3.7, z: c.z + 4.6, lx: c.x + 0.6, ly: y + 3.3, lz: c.z - 14, fov: 56 }, face = { x: c.x + 2.1, y: y + 3.2, z: c.z - 4.4, lx: c.x, ly: y + 3.35, lz: c.z, fov: 42 }; T.hold(wide); k.after(0.9, () => { T.fade(false, 700); P.color(); }); const g = (key) => ((s.talk || {})[key] || {}).lines || [];
        k.after(2.2, () => k.dialogue(g('reveal'), { wide, shots: { 'm52.16': 'wide', 'm52.17': north, 'm52.18': north }, holdCam: true, then: () => { cr.cheer = 0.8; k.dialogue(g('end'), { wide, shots: { 'm52.19': face, 'm52.21': 'wide' }, then: () => { end = true; } }); } }));
      }
      return end ? 'done' : 'hold';
    },
    target: () => null, objective: () => 'הנשר עומד בכיכר', debug: () => ({ mode: 'square' }),
  };
}
export const STAGES = { m52_meet: seen(meetStage), m52_dive: seen(diveStage), m52_fly: seen(flyStage), m52_square: seen(squareStage) };

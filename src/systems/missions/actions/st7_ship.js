// m31 "לילה טוב, אונייה" (פרק 7, מכונה 125): זרקור על הצוק, ו"כוכב הים" שנוסעת אחרי כתם האור — בין הסלעים אל הים הפתוח.
//   m31_light — ניגשים לזרקור, ומושכים את האונייה: חצים מזיזים את הכתם, האונייה פונה אליו לאט. איבדה אותו — שוב נוסעת אל המגדלור.
//   m31_cliff — האונייה חולפת, הקברניט ברמקול, נחום, וראש העיר בטלפון.
// האונייה היא "כוכב הים" של הצי עצמו (traffic.shipAway): אותה גאומטריה ואותו חומר, והיא יוצאת מהמסלול הקבוע בזמן השלב.
// בלי כישלון: נגעה בסלע — מסך קצר, חוזרת למצוף האחרון, וכל פעם קצת יותר קל.
import * as THREE from 'three';
import { clamp, dist, headingOf, wrap, fx, fz } from './ch56_kit.js';
import { mat, box, cyl } from '../jobs/fx.js';
import { rocksSteps, seaMaterial, foamMaterial } from './ch4_wreck.js';
import { tools, glow, pool, shaft, lerp, smooth, NIGHT, seen } from './st7_kit.js';

const LAMP = { x: 183, z: 2100 }; // הזרקור
const HOUSE = { x: 196, z: 2050 }; // המגדלור: לשם היא נוסעת לבד
const SCALE = 0.62, HALF = 46, BEAM = 7.5; // האונייה: ~93 מ'
const START = { x: -470, z: 2006 };
// המצופים הירוקים: האונייה עוברת ביניהם. n — כיוון ההפלגה, w — חצי הרוחב
const GATES = [{ x: -205, z: 2140, w: 44 }, { x: -85, z: 2296, w: 36 }, { x: 70, z: 2436, w: 60 }];
const R = (x, z, r, h) => ({ x, z, r, h });
export const REEF = [
  R(-88, 2010, 13, 9), R(-62, 2042, 11, 7), R(-96, 2066, 9, 5), R(-46, 2078, 12, 8), R(-104, 2118, 10, 6), R(-60, 2126, 13, 9), R(-20, 2150, 10, 6), R(-28, 2204, 12, 7), R(6, 2246, 9, 5),
  R(-205, 2262, 13, 9), R(-178, 2300, 10, 6), R(-222, 2222, 9, 5), R(-138, 2368, 12, 8), R(-108, 2404, 9, 5),
];

const keep = (k) => k.unlinger('m31-sea');
function sea(k) { // סלעים, קצף, מצופים, ואונייה — אותו סט לשני השלבים
  const { E } = k, S = { ready: false, ship: null, x: START.x, z: START.z, h: Math.PI / 2, v: 0, roll: 0, buoys: [] };
  const it = rocksSteps(REEF);
  k.onTick(() => { // הסלעים נבנים במנות של 3 מ"ש, בלי עצירה
    if (S.rocks) return;
    const t0 = performance.now(); let q = it.next();
    while (!q.done && performance.now() - t0 < 3) q = it.next();
    if (!q.done) return;
    const m = new THREE.Mesh(q.value.rocks, seaMaterial()), f = new THREE.Mesh(q.value.foam, foamMaterial());
    m.name = 'm31-rocks'; f.renderOrder = 2; m.userData.own = [q.value.rocks]; f.userData.own = [q.value.foam];
    k.add(m); k.add(f); S.rocks = m;
  });
  // האונייה של הצי
  const T = E.api('traffic'), away = () => { try { return T.shipAway ? T.shipAway('cruise') : null; } catch { return null; } };
  const sh = away(), src = sh && sh.obj && sh.obj.children[0], G = new THREE.Group();
  if (src) { const b = new THREE.Mesh(src.geometry, src.material); b.scale.setScalar(SCALE); b.castShadow = false; G.add(b); }
  else { // בלי הצי (גיבוי): גוף, סיפונים וארובה
    const w = mat('#f2f2ee', { r: 0.6 }), d = mat('#1d4f7a', { r: 0.6 }), at = (o, x, y, z) => { o.position.set(x, y, z); G.add(o); };
    at(box(15, 6, 88, d), 0, 2, 0); at(box(13, 8, 60, w), 0, 9, 6); at(box(4, 6, 6, d), 0, 16, 16);
  }
  k.every(60, away);
  for (const [c, x, y, z, r] of [[0xff3020, -8, 9, -14, 7], [0x30ff70, 8, 9, -14, 7], [0xfff2d0, 0, 22, -20, 11], [0xffd9a0, 0, 10, 26, 16]]) { const g = glow(c, r, 0.8); g.position.set(x, y, z); G.add(g); }
  S.ship = k.add(G);
  // מצופים: ירוקים לשערים
  GATES.forEach((g, i) => {
    const a = GATES[i + 1] || { x: g.x + 90, z: g.z + 80 }, p = i ? GATES[i - 1] : START, h = headingOf(a.x - p.x, a.z - p.z);
    g.h = h;
    const L = [-1, 1].map((sd) => {
      const o = new THREE.Group(), y = mat('#1f8a4c', { r: 0.5, e: 0x0c5a2c, ei: 0.8 });
      const c1 = cyl(1.6, 1.4, y), c2 = cyl(0.5, 4.2, y); c1.position.y = 0.5; c2.position.y = 3; o.add(c1, c2);
      const l = glow(0x3dff8a, 24, 0.9), l3 = glow(0xd8ffe6, 6, 1); l.position.y = l3.position.y = 5.6; o.add(l3); o.add(l); o.userData.l = l;
      o.position.set(g.x + Math.cos(h) * g.w * sd, 0.2, g.z + Math.sin(h) * g.w * sd);
      return k.add(o);
    });
    S.buoys.push(L);
  });
  S.gate = (n) => S.buoys.forEach((L, i) => L.forEach((o) => { o.userData.on = i === n; }));
  k.onFrame((dt, t) => {
    G.position.set(S.x, 0.05 + Math.sin(t * 0.7) * 0.25, S.z); G.rotation.set(0, -S.h, S.roll, 'YXZ');
    S.buoys.forEach((L, i) => L.forEach((o, j) => { o.position.y = 0.2 + Math.sin(t * 1.3 + i * 2 + j) * 0.3; o.userData.l.material.opacity = o.userData.on ? 0.75 + 0.25 * Math.sin(t * 5) : 0.12; }));
    try { if (T.wakeFeed) T.wakeFeed('m31', S.x, S.z, S.h, S.v, BEAM * 0.8, 92); } catch { /* */ }
  });
  return S;
}

// הזרקור: רגל, מזלג וגוף שמסתובבים
function projector(k) {
  const g = new THREE.Group(), head = new THREE.Group(), y0 = k.ground(LAMP.x, LAMP.z), dk = mat('#2a2f35', { r: 0.5, m: 0.4 }), gd = mat('#d9a441', { r: 0.4, m: 0.5 });
  const add = (o, x, y, z, rx = 0, p = g) => { o.position.set(x, y, z); o.rotation.x = rx; p.add(o); return o; };
  add(box(1.5, 0.12, 1.5, dk), 0, 0.06, 0); add(cyl(0.09, 1.0, dk), 0, 0.6, 0); add(box(1.15, 0.08, 0.14, dk), 0, 1.1, 0); for (const x of [-0.55, 0.55]) add(box(0.08, 0.7, 0.14, dk), x, 1.45, 0);
  add(cyl(0.46, 0.8, dk), 0, 0, 0, Math.PI / 2, head); add(cyl(0.5, 0.08, gd), 0, 0, -0.42, Math.PI / 2, head); add(cyl(0.42, 0.02, mat('#fff6da', { e: 0xfff0c0, ei: 1.6 })), 0, 0, -0.47, Math.PI / 2, head); add(box(0.3, 0.05, 0.05, gd), 0, 0.1, 0.5, 0, head);
  head.position.y = 1.6; g.add(head); g.position.set(LAMP.x, y0, LAMP.z); k.add(g);
  const lens = glow(0xfff0c0, 2.6, 0); lens.position.set(0, 0, -0.6); head.add(lens);
  return { g, head, y: y0 + 1.6, aim(p) { const dx = p.x - LAMP.x, dz = p.z - LAMP.z; g.rotation.y = -headingOf(dx, dz); head.rotation.x = -Math.atan2(y0 + 1.6 - 0.4, Math.hypot(dx, dz)); }, on(v) { lens.material.opacity = v; } };
}
const nahumAt = () => ({ x: LAMP.x + 2.1, z: LAMP.z + 1.5, h: headingOf(-2.1, -1.5) });
const standAt = () => ({ x: LAMP.x + 1.35, z: LAMP.z - 0.15, h: -Math.PI / 2 - 0.3 });

function lightStage(k) {
  const { E, st } = k, T = tools(k);
  let S = null, P = null, core = null, spot = null, ray = null, mode = 'go', n = 0, tries = 0, lit = 0, moved = 0, far = 0, camX = null, booted = false, end = 0;
  const aim = { x: -330, z: 2040 };
  const ease = () => Math.min(1, tries / 4);
  function boot() {
    booted = true; keep(k); NIGHT(E);
    S = sea(k); P = projector(k); S.gate(-1); P.aim(aim);
    spot = k.add(pool(0xffe9a8, 46, 0)); core = k.add(pool(0xfffbe8, 20, 0)); ray = k.add(shaft(0xfff0c4, 0)); ray.visible = false;
    k.npc('nahum', nahumAt());
    const d = st.stgData;
    if (d) { n = clamp(d.n | 0, 0, GATES.length - 1); tries = d.tries | 0; T.mark('take'); if (n) T.mark('gate'); start(); } else st.phase = 'go';
  }
  function place(i) { // האונייה בנקודת ההתחלה של שער i
    const p = i ? GATES[i - 1] : START, g = GATES[i];
    S.x = p.x; S.z = p.z; S.h = i ? headingOf(g.x - p.x, g.z - p.z) : headingOf(HOUSE.x - p.x, HOUSE.z - p.z); S.v = 6;
    aim.x = p.x + fx(S.h) * 95; aim.z = p.z + fz(S.h) * 95;
  }
  function start() {
    T.stand(standAt()); k.lock(true); k.pose('work'); mode = 'aim'; st.phase = 'aim' + n; place(n); S.gate(n);
    ray.visible = true; k.sound('clank'); camX = null; k.dirty();
    if (!T.said('take')) T.say('take');
  }
  function hit() {
    mode = 'back'; tries++; S.v = 0; k.sound('shipHorn'); T.hint([], null);
    k.after(0.7, () => T.blink(() => { place(n); mode = 'aim'; camX = null; T.say('again', null, 45); k.dirty(); }));
  }
  function sail(dt) {
    // הכתם: חצים, מהר ככל שהוא רחוק. גבולות המפרץ שלפני הצוק
    const ax = T.axis('x'), ay = T.axis('y'), c = 62 * dt;
    if (ax || ay) moved += dt;
    // ימינה/שמאלה ולמעלה/למטה כמו שרואים במצלמה: היא מסתכלת מהצוק מערבה־דרומה
    const h = camH(), rx = Math.cos(h), rz = Math.sin(h);
    aim.x = clamp(aim.x + (rx * ax + fx(h) * ay) * c, -520, 130); aim.z = clamp(aim.z + (rz * ax + fz(h) * ay) * c, 1930, 2560);
    // האונייה: רואה את הכתם כשהוא לפניה
    const bow = { x: S.x + fx(S.h) * HALF, z: S.z + fz(S.h) * HALF }, d = dist(bow, aim), a = wrap(headingOf(aim.x - S.x, aim.z - S.z) - S.h);
    const g = GATES[n], sees = moved > 0.15 && d < 210 + 60 * ease() && Math.abs(a) < 1.45, was = lit;
    lit = clamp(lit + (sees ? dt * 1.6 : -dt * 0.8), 0, 1);
    let want = lit > 0.35 ? headingOf(aim.x - S.x, aim.z - S.z) : headingOf(HOUSE.x - S.x, HOUSE.z - S.z);
    if (tries > 2 && (moved > 0.4 || tries > 5)) { const b = headingOf(g.x - S.x, g.z - S.z), q = Math.min(0.85, (tries - 2) * 0.3); want += wrap(b - want) * q; } // נתקעו כמה פעמים: הקברניט כבר זוכר את הדרך
    const rate = (lit > 0.35 ? 0.2 : 0.09) * (1 + ease() * 0.4), turn = clamp(wrap(want - S.h), -rate * dt, rate * dt);
    S.h += turn; S.roll = lerp(S.roll, clamp(-turn / dt * 0.12, -0.03, 0.03), dt);
    S.v = lerp(S.v, 11.5 - 2.5 * ease(), dt * 0.5); S.x += fx(S.h) * S.v * dt; S.z += fz(S.h) * S.v * dt;
    if (lit > 0.5 && was <= 0.5) T.say('got');
    if (T.said('got') && lit < 0.2) { if ((far += dt) > 2.5 && !k.busy()) { far = 0; T.say('lost', null, 14); } } else far = 0;
    // סלעים
    let near = 1e9;
    for (const q of REEF) for (const f of [HALF * 0.92, 0, -HALF * 0.85]) near = Math.min(near, Math.hypot(S.x + fx(S.h) * f - q.x, S.z + fz(S.h) * f - q.z) - q.r * (1 - 0.35 * ease()) - BEAM);
    if (near < 0) { hit(); return; }
    if (near < 24 && !k.busy()) T.say('rock', null, 16);
    // השער: עברנו את הקו שלו
    const f = (S.x - g.x) * fx(g.h) + (S.z - g.z) * fz(g.h), r = Math.abs((S.x - g.x) * Math.cos(g.h) + (S.z - g.z) * Math.sin(g.h));
    if (f > -6 && r < g.w + 14) next();
    else if (f > 70 || S.x > 150 || S.z < 1900 || dist(S, { x: -100, z: 2200 }) > 520) hit(); // יצאה מהדרך: חוזרים למצוף האחרון
  }
  function next() {
    k.sound('ding'); n++;
    if (n === 1) T.say('gate');
    if (n < GATES.length) { st.phase = 'aim' + n; S.gate(n); k.dirty(); return; }
    mode = 'out'; end = 0; T.hint([], null); S.gate(-1); k.sound('shipHorn'); k.after(1.6, () => k.sound('shipHorn'));
    T.say('out', () => { end = Math.max(end, 3.4); });
    k.dirty();
  }
  const EYE = { x: 236, y: 78, z: 2150 };
  const camH = () => headingOf((camX ? camX.x : -100) - EYE.x, (camX ? camX.z : 2180) - EYE.z);
  function camera(dt) {
    const m = { x: S.x * 0.6 + aim.x * 0.4, z: S.z * 0.6 + aim.z * 0.4 };
    if (!camX) camX = m; else { camX.x = lerp(camX.x, m.x, dt * 0.9); camX.z = lerp(camX.z, m.z, dt * 0.9); }
    const d = dist(EYE, camX);
    T.hold({ ...EYE, lx: camX.x, ly: 0, lz: camX.z, fov: clamp(2 * Math.atan2(150, d) * 57.3, 30, 52) });
  }
  return {
    tick(dt) {
      if (!booted) boot();
      if (mode === 'go') { st.req = dist(E.pos(), LAMP) < 30 ? { foot: true } : null; return 'hold'; }
      if (mode === 'aim') { sail(dt); if (mode === 'aim') T.hint(['←', '→', '↑', '↓'], 'הזז את האור', lit > 0.35 ? 'הקברניט הולך אחריך' : 'כוון לפני החרטום'); }
      if (mode === 'aim' || mode === 'back') { camera(dt); if (((k._al = (k._al || 0) + dt) > 4)) { k._al = 0; k.alive(); } }
      if (mode === 'out') {
        end += dt; S.v = lerp(S.v, 13, dt); S.x += fx(S.h) * S.v * dt; S.z += fz(S.h) * S.v * dt;
        const c = smooth(end / 5); T.hold({ x: lerp(EYE.x, S.x + 150, c), y: lerp(EYE.y, 26, c), z: lerp(EYE.z, S.z + 70, c), lx: S.x, ly: 8, lz: S.z, fov: 46 });
        k.alive();
        if (end > 7 && !k.busy()) return 'done';
        if (end > 14) return 'done';
      }
      P.aim(aim); const w = mode === 'aim' ? 1 : mode === 'back' ? 0.4 : 0;
      const q = lerp(spot.material.opacity, w * 0.95, dt * 4); spot.material.opacity = q; ray.material.opacity = q * 0.26; P.on(q);
      const L = dist(LAMP, aim); spot.position.set(aim.x, 0.75, aim.z); core.position.set(aim.x, 0.8, aim.z); core.material.opacity = q; spot.scale.setScalar(0.85 + 0.15 * Math.sin(k.t * 9) * 0.1);
      ray.userData.set({ x: LAMP.x, y: P.y, z: LAMP.z }, { x: aim.x, y: 0.6, z: aim.z }, 9 + L * 0.035);
      return 'hold';
    },
    interact() { if (mode !== 'go' || E.pos().vid || dist(E.pos(), standAt()) > 3) return false; start(); return true; },
    target() { if (mode !== 'go') return null; const p = standAt(); return dist(E.pos(), p) < 1.6 && !E.pos().vid ? null : { x: p.x, z: p.z, radius: 1.4, label: 'הזרקור' }; },
    objective() {
      if (mode === 'go') return !E.pos().vid && dist(E.pos(), standAt()) <= 3 ? 'F — תפוס את הזרקור' : 'לך אל הזרקור של הפסטיבל, ליד נחום';
      return mode === 'out' ? '"כוכב הים" בים הפתוח' : `משוך את האונייה בין המצופים הירוקים · ${Math.min(n + 1, GATES.length)} מתוך ${GATES.length}`;
    },
    save: () => (mode === 'go' ? null : { n: Math.min(n, GATES.length - 1), tries }),
    load(d) { if (!booted) return; n = clamp(d.n | 0, 0, GATES.length - 1); tries = d.tries | 0; T.mark('take'); start(); },
    exit() { k.pose(null); st.req = undefined; },
    debug: () => ({ mode, n, tries, lit, ship: S && { x: S.x, z: S.z, h: S.h }, aim: { ...aim }, gates: GATES, camH: camH() }),
  };
}

function cliffStage(k) {
  const { E, s } = k, T = tools(k);
  let S = null, on = false, done = false, t = 0;
  return {
    tick(dt) {
      if (!on) {
        on = true; keep(k); NIGHT(E); S = sea(k); projector(k); S.gate(-1);
        S.x = 20; S.z = 2330; S.h = 2.2; S.v = 2.2; k.lock(true); T.stand({ x: LAMP.x + 1.2, z: LAMP.z + 0.9, h: Math.PI - 0.5 });
        k.npc('nahum', nahumAt());
        // הצילום הכללי מצד הים: רואים את הפנים, ומאחוריהם את המגדלור
        const y = k.ground(LAMP.x, LAMP.z), out = { x: LAMP.x - 4, y: y + 6, z: LAMP.z - 8, lx: 60, ly: 4, lz: 2310, fov: 42 }, two = { x: LAMP.x - 1.2, y: y + 1.75, z: LAMP.z + 5.6, lx: LAMP.x + 1.75, ly: y + 1.5, lz: LAMP.z + 0.4, fov: 44 };
        k.after(0.3, () => { k.sound('shipHorn'); });
        k.dialogue(s.lines, { wide: two, shots: { 'm31.17': out, 'm31.19': two, 'm31.20': 'yosef', 'm31.21': 'yosef', 'm31.22': two }, then: () => { done = true; } });
        k.linger('m31-sea', { x: LAMP.x, z: LAMP.z }, 260);
      }
      t += dt; S.x += fx(S.h) * S.v * dt; S.z += fz(S.h) * S.v * dt;
      return done ? 'done' : 'hold';
    },
    objective: () => 'על הצוק',
    target: () => null,
    debug: () => ({ mode: 'cliff', t }),
  };
}
export const STAGES = { m31_light: seen(lightStage), m31_cliff: seen(cliffStage) };

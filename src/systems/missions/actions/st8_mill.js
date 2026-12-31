// m38 "הילד עם הפנס" (פרק 8, מכונה 136): ערב. אליקים מוביל אותנו מאחורי הגדר, ומים שזורמים באמת בתעלות מסובבים את הטחנה.
//   m38_meet  — ליד השער: הילד, הפנס, ו"אין חניה" · m38_walk — אחרי הפנס, לאורך המים
//   m38_water — שלושה סכרים ובול עץ: כל סכר נפתח ונסגר בכל רגע, והמים הולכים לאן שפתוח
//   m38_light — הגלגל מסתובב, שמונה חלונות נדלקים, ור׳ שמעון
// בלי כישלון: מים במקום הלא נכון מרטיבים את יוני. מי שעומד 14 שנ' — אליקים רץ לסכר הנכון ומרים את הפנס.
import * as THREE from 'three';
import { dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { batch } from './ch6_deed.js';
import { makeProp, registerProp } from './props.js';
import { logAction } from './real.js';
import { tools, glow, lerp, seen } from './st7_kit.js';
import { GATE, HOUSES, VILLAGE } from '../../../shared/north8.js';
import { N8, hold, sim, loc, WORKS, clearCars } from './st8_world.js';

registerProp('ship_lamp', () => { const B = batch(); B.cyl('#8a6a2c', 0.15, 0.04, 0.15, 0, 0.02, 0); B.cyl('#ffe9b0', 0.11, 0.15, 0.11, 0, 0.12, 0); B.cyl('#8a6a2c', 0.16, 0.05, 0.16, 0, 0.22, 0); B.cyl('#6b5020', 0.08, 0.05, 0.08, 0, 0.26, 0); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; B.box('#8a6a2c', 0.014, 0.18, 0.014, Math.cos(a) * 0.068, 0.12, Math.sin(a) * 0.068); } B.pipe('#c9a44a', [-0.06, 0.28, 0], [0, 0.36, 0], 0.008); B.pipe('#c9a44a', [0.06, 0.28, 0], [0, 0.36, 0], 0.008); const m = B.mesh({ r: 0.4, m: 0.3, e: 0x3a2a10 }), g = new THREE.Group(); g.add(m); return { group: g, size: [0.16, 0.36, 0.16], height: 0.36, dispose() { for (const o of m.userData.own) o.dispose(); } }; });

const evening = (E, h) => { const t = E.tod(); if (t < h - 0.4 || t > 23) { try { E.api('core').setTime(h); } catch { /* */ } } };
const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
const MEET = loc(GATE, 7.6, 4.6), KID = { ...loc(GATE, 9.6, 5.4), h: GATE.h - 1.9 };
const TRACK = [loc(GATE, 8.8, 2.2), loc(GATE, 8.8, -3), { x: 1385, z: -921 }, { x: 1382, z: -897 }, { x: 1372, z: -876 }, { x: 1338, z: -869 }, { x: 1309, z: -873 }];
const END = TRACK[TRACK.length - 1], K = WORKS;
const POS = { shabtai: { x: 1284.6, z: -880.6, h: -2.4 }, yoni: { x: K.bEnd.x + 0.2, z: K.bEnd.z + 1.5, h: 0.75 }, elyakim: { x: 1300, z: -876, h: -1.7 } };
// איפה עומדים ליד כל סכר, ומה שמו
const GATES = { a: { x: K.a.x + 1.45, z: K.a.z + 0.9, name: 'הסכר העליון' }, b: { x: K.b.x - 1.0, z: K.b.z - 1.35, name: 'הסכר של הגינה' }, c: { x: K.c.x - 0.6, z: K.c.z - 1.6, name: 'הסכר של הטחנה' } };
const LOGP = { x: K.wheel.x + 1.75, z: K.wheel.z - 2.9 };

function lamp(k, id = 'elyakim') { // הפנס ביד של אליקים: זוהר שהולך איתו
  const p = makeProp('ship_lamp', {}), g = glow(0xffc870, 1.9, 0.9), d = glow(0xffffff, 0.34, 1), pool = glow(0xffb050, 5, 0.22); k.add(p.group); k.add(g); k.add(d); k.add(pool); k.onDispose(() => p.dispose()); const L = { up: 0, t: 0 };
  k.onFrame((dt) => { L.t += dt; const n = k.get(id); for (const q of [p.group, g, d, pool]) q.visible = !!n; if (!n) return; L.k = lerp(L.k || 0, L.up, Math.min(1, dt * 6)); const h = n.heading, x = n.x + Math.cos(h) * 0.24 + Math.sin(h) * 0.22, z = n.z + Math.sin(h) * 0.24 - Math.cos(h) * 0.22, y = n.y + 0.5 + L.k * 0.75; p.group.position.set(x, y - 0.12, z); p.group.rotation.y = -h; g.position.set(x, y, z); d.position.set(x, y, z); pool.position.set(x, n.y + 0.25, z); g.material.opacity = 0.8 + 0.12 * Math.sin(L.t * 11); }); return L;
}
function crew(k, o = {}) { for (const id of ['shabtai', 'yoni', 'elyakim']) { const p = (o[id] || POS[id]), g = k.get(id); if (!g || dist(g, p) > 1.2) k.npc(id, p, { keep: true }); } }

function meetStage(k) {
  const { E, s, st } = k, T = tools(k); let mode = 'go', L = null;
  const cam = (r, f, u, lr, lf, lu, fov) => { const a = loc(GATE, r, f), b = loc(GATE, lr, lf), y = groundY(E, KID.x, KID.z); return { x: a.x, y: y + u, z: a.z, lx: b.x, ly: y + lu, lz: b.z, fov }; };
  return {
    reopen: true, tick(dt) {
      const W = world(k), p = E.pos(); if (W) sim(dt); if (!k.ev && dist(p, GATE) < 260) { k.ev = true; evening(E, 19.05); }
      if (mode === 'go') {
        if (dist(p, GATE) < 90 && !k.get('elyakim')) { k.npc('elyakim', KID, { keep: true }); L = lamp(k); k.npc('yoni', { ...loc(GATE, 6.3, 7.4), h: GATE.h + 2.4 }, { keep: true }); k.npc('shabtai', { ...loc(GATE, 8.4, 8.2), h: GATE.h + 2.9 }, { keep: true }); }
        st.req = p.vid && dist(p, MEET) < 20 && p.kmh < 30 ? { foot: true } : null; if (!W || p.vid || dist(p, MEET) > 5 || k.busy()) return 'hold'; st.req = undefined; clearCars(k, loc(GATE, 7.5, 7.5), 9, { ...loc(GATE, -1.4, 17), h: GATE.h + Math.PI }); clearCars(k, loc(GATE, 4.6, 12.2), 8, { ...loc(GATE, -1.4, 25), h: GATE.h + Math.PI }); /* שם עומדת המצלמה */ T.stand({ ...MEET, h: headingOf(KID.x - MEET.x, KID.z - MEET.z) }); mode = 'talk'; if (L) L.up = 1; k.warmFaces(true); k.lightYosef(true);
        k.dialogue(s.lines, { wide: cam(4.6, 12.2, 1.9, 8.6, 5.4, 1.05, 44), then: () => { mode = 'done'; } });
      }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => (mode === 'go' ? { x: MEET.x, z: MEET.z, radius: E.pos().vid ? 14 : 4, label: 'הילד עם הפנס' } : null), objective: () => (mode === 'go' ? 'סע אל השער של כפר הנשר' : 'הילד עם הפנס'), exit() { st.req = undefined; }, debug: () => ({ mode }),
  };
}

function walkStage(k) {
  const { E, st, N } = k, T = tools(k); let mode = 'go', i = 0, L = null, wait = 0, said = 0, t = 0; const total = TRACK.length;
  const near = (p) => { let b = 0, bd = 1e9; TRACK.forEach((q, n) => { const d = dist(p, q); if (d < bd) { bd = d; b = n; } }); return b; };
  function start() { const p = E.pos(); i = dist(p, KID) < 26 ? 0 : near(p); const q = TRACK[Math.min(total - 1, i)]; const g = k.get('elyakim'); if (!g || dist(g, p) > 30) k.npc('elyakim', { x: i ? q.x : KID.x, z: i ? q.z : KID.z, h: GATE.h }, { keep: true }); L = lamp(k); crew(k, { elyakim: k.get('elyakim') || KID }); mode = 'walk'; k.dirty(); }
  return {
    reopen: true, tick(dt) {
      const W = world(k); if (!W) return 'hold'; sim(dt); evening(E, 19.1); t += dt; const p = E.pos(); if (mode === 'go') start(); st.req = p.vid && dist(p, GATE) < 40 ? { foot: true } : null;
      const g = k.get('elyakim'); if (!g) { mode = 'go'; return 'hold'; } const q = TRACK[i], me = dist(p, g), dn = Math.max(0.01, dist(g, q));
      // הולך לפנינו, מחכה כשמתרחקים, ורץ כשרצים אחריו
      if (me > 13) { wait = 1; if (N) { N.lookAt('elyakim', p.x, null, p.z); } L.up = 1; if (g.state === 'walk') N.walkTo('elyakim', g.x, g.z); } else if (me < 9 || !wait) { if (wait || g.state !== 'walk' || k._i !== i) { N.walkTo('elyakim', q.x, q.z, 2.4); k._i = i; } wait = 0; L.up = 0; }
      if (dn < 1.4 && i < total - 1) { i++; } const lines = ['way1', 'way2', 'way3']; if (said < 3 && i > said * 1.5 && me < 14 && !k.busy()) T.say(lines[said++]);
      if (dist(p, END) < 9 && !p.vid && (dist(g, END) < 9 || t > 60)) return 'done'; return 'hold';
    },
    target() { const g = k.get('elyakim'), p = E.pos(); if (mode !== 'walk' || !g) return { x: MEET.x, z: MEET.z, radius: 5, label: 'אליקים' }; return dist(p, END) < 16 ? { x: END.x, z: END.z, radius: 6, label: 'הטחנה' } : { x: g.x, z: g.z, radius: 3, label: 'אליקים' }; },
    objective: () => (E.pos().vid ? 'E — צא מהרכב. משם הולכים ברגל' : wait ? 'אליקים מחכה לך' : 'לך אחרי הפנס של אליקים'),
    save: () => null, exit() { st.req = undefined; }, debug: () => ({ mode, i, end: END }),
  };
}

function waterStage(k) {
  const { E, st, N, P } = k, T = tools(k), D = st.stgData; let W = null, L = null, jam = false, cur = null, hk = 0, idle = 0, t = 0, goal = null, gT = 0, ran = null, pull = 0, knock = 0, wetT = 0, over = 0;
  const G = { a: D ? D.a : 0, b: D ? D.b : 1, c: D ? D.c : 1 };
  function begin() { W.want = { ...G }; Object.assign(W.gate, G); W.logOut = !!(D && D.log); jam = !!(D && D.jam); if (D) { const F = W.flow; if (G.a) { F.s1.f = F.s1.v = 1; if (!G.b) { F.s3.f = 0.75; F.s3.v = 1; } else F.s2.f = F.s2.v = 1; } } W.litWant = new Array(9).fill(0); W.lit = new Array(9).fill(0); evening(E, 19.2); L = lamp(k); crew(k); k.lightYosef(true); if (D && D.log) { W.logAt = new THREE.Vector3(LOGP.x + 1.2, W.y + 0.25, LOGP.z - 0.6); } k.onDispose(() => { if (N8.get()) N8.get().logAt = null; }); T.say('start'); }
  // מה עכשיו: הסכר הבא, או בול העץ
  function want() { if (!G.a) return 'a'; if (G.b) return 'b'; if (!W.logOut) { if (!jam) return G.c ? 'wait' : 'c'; return G.c ? 'c' : 'log'; } return G.c ? 'wait' : 'c'; }
  const at = (id) => (id === 'log' ? LOGP : GATES[id]);
  const nearest = () => { const p = E.pos(); if (p.vid) return null; let b = null, bd = 2.3; for (const id of ['a', 'b', 'c', 'log']) { if (id === 'log' && (W.logOut || !jam)) continue; const d = dist(p, at(id)); if (d < bd) { bd = d; b = id; } } return b; };
  const words = (id) => (id === 'log' ? 'שלוף את בול העץ' : (G[id] ? 'הורד את ' : 'הרם את ') + GATES[id].name);
  function release() { if (!cur) return; if (cur !== 'log') W.want[cur] = G[cur]; else if (!W.logOut) W.logAt = null; cur = null; hk = 0; k.pose(null); k.lock(false); k.dirty(); }
  function turned(id) {
    G[id] = G[id] ? 0 : 1; W.want[id] = G[id]; W.gate[id] = G[id]; k.sound('clank'); logAction(k.M, k.s, E, 'open', 'sluice_' + id); st.phase = `w${G.a}${G.b}${G.c}${+jam}${+W.logOut}`; idle = 0;
    if (id === 'a' && G.a) { T.say('a'); } if (id === 'b' && !G.b && G.a) T.say('b'); if (id === 'c' && !G.c && jam) T.say('c'); if (id === 'a' && !G.a) T.say('a_shut');
  }
  return {
    reopen: true, tick(dt) {
      W = world(k); if (!W) return 'hold'; if (!L) begin(); sim(dt); t += dt; const p = E.pos(); st.req = p.vid ? { foot: true } : null; k.crowd(1);
      // מים שמגיעים ליוני
      if (W.garden && !k.wet) { k.wet = true; k.sound('splashSmall'); T.say('wet'); wetT = 2.4; if (N) N.wave('yoni', true); } if (wetT > 0 && (wetT -= dt) <= 0 && N) { N.wave('yoni', false); k.walk('yoni', [{ x: POS.yoni.x + 2.6, z: POS.yoni.z - 1.4 }], { h: 0.9 }); }
      if (W.push && !W.logOut && W.stuck > 0.92 && !jam) { jam = true; st.phase = `w${G.a}${G.b}${G.c}10`; k.sound('clank'); T.say('jam'); idle = 0; k.dirty(); }
      // החזקת F
      if (cur) {
        if (!E.actionDown()) { release(); return "hold"; }
        if (cur === 'log') { if (W.push) { release(); return 'hold'; } hk = Math.min(1, hk + dt / 3.2); const y = W.y, e = hk * hk * (3 - 2 * hk); W.logAt = _v.set(lerp(K.wheel.x, LOGP.x + 1.2, e), lerp(y + 0.3, y + 0.25, e) + Math.sin(e * Math.PI) * 0.55, lerp(K.wheel.z - 1.15, LOGP.z - 0.6, e)); W.logTurn = 0.32 + e * 1.1; if (hk >= 1) { W.logOut = true; k.sound('clank'); logAction(k.M, k.s, E, 'take', 'log'); T.say('log'); st.phase = `w${G.a}${G.b}${G.c}11`; const c = cur; void c; cur = null; hk = 0; k.pose(null); k.lock(false); idle = 0; k.dirty(); } }
        else { hk = Math.min(1, hk + dt / 1.7); W.want[cur] = G[cur] ? 1 - hk : hk; W.gate[cur] = W.want[cur]; if (hk >= 1) { const id = cur; cur = null; hk = 0; k.pose(null); k.lock(false); turned(id); k.dirty(); } }
        return 'hold';
      }
      if (knock > 0) knock -= dt; { const n = nearest(), q = want(); T.hint(['F'], n && n !== q ? words(n) : null, ''); } // סכר שהוא לא הבא בתור: אפשר לגעת, אבל ההוראה למעלה נשארת על המטרה
      const q = want(); if (q !== goal) { goal = q; gT = 0; ran = null; k.dirty(); } gT += dt; idle += dt;
      if (q !== 'wait' && idle > 14 && ran !== q) { ran = q; const o = at(q), to = { x: o.x + (q === 'log' ? 1.4 : -1.5), z: o.z + (q === 'log' ? 0.8 : -0.6) }; k.walk('elyakim', [to], { then: () => { if (L) L.up = 1; if (N) N.lookAt('elyakim', E.pos().x, null, E.pos().z); } }); L.up = 1; T.say('hint_' + q, null, 40); }
      if (W.logOut && G.a && !G.b && G.c && W.spin > 0.85) { over += dt; if (over > 0.7) return 'done'; } else over = 0;
      return 'hold';
    },
    interact() {
      if (!W || cur) return false; const id = nearest(); if (!id) return false; const o = at(id); idle = 0;
      if (id === 'log' && (W.push || W.flow.s4.v > 0.35)) { if (knock <= 0) { knock = 1.4; k.sound('splashSmall'); T.say('strong', null, 6); const p = E.pos(); P.teleport(p.x + 0.9, p.z - 1.1, headingOf(-0.9, 1.1)); } return true; }
      const to = id === 'log' ? K.wheel : K[id]; cur = id; hk = 0; const p = E.pos(); P.teleport(o.x + (p.x - o.x) * 0.3, o.z + (p.z - o.z) * 0.3, headingOf(to.x - o.x, to.z - o.z)); k.pose('work'); k.lock(true); k.dirty(); return true;
    },
    target() { if (!W || cur) return null; const q = want(); if (q === 'wait' || gT < 3 || dist(E.pos(), at(q)) < 1.7) return null; return { x: at(q).x, z: at(q).z, radius: 1.5, label: q === 'log' ? 'בול העץ' : GATES[q].name }; },
    objective() {
      if (!W) return 'לך אל הטחנה'; if (cur) return `${words(cur)}… ${Math.round(hk * 100)}%`; const n = nearest(), q = want(); if (n && n === q) return 'F — החזק: ' + words(n);
      return q === 'a' ? 'הרם את הסכר העליון' : q === 'b' ? 'המים בורחים לגינה. הורד את הסכר של הגינה' : q === 'log' ? 'שלוף את בול העץ מתחת לגלגל' : q === 'c' ? (jam && !W.logOut ? 'הגלגל תקוע. הורד קודם את הסכר של הטחנה' : 'הרם את הסכר של הטחנה') : 'המים בדרך אל הגלגל';
    },
    save: () => (L ? { a: G.a, b: G.b, c: G.c, jam, log: !!(W && W.logOut) } : null),
    exit() { if (cur) release(); T.hint([], null); st.req = undefined; }, debug: () => ({ mode: cur ? 'hold' : 'water', G: { ...G }, jam, want: W ? want() : null, near: W ? nearest() : null, spin: W && +W.spin.toFixed(2), at: W && want() !== 'wait' ? at(want()) : null, stuck: W && +W.stuck.toFixed(2) }),
  };
}
const _v = new THREE.Vector3();

function lightStage(k) {
  const { E, s, st, N } = k, T = tools(k); let mode = 'go', W = null, t = 0, lit = 0, D = st.stgData, all = false, ride = null;
  const YOS = { x: 1303, z: -884, h: 0.9 }, SH = { x: 1308.5, z: -887.5, h: -2.3 }, base = () => W.y;
  const cam = (x, z, u, lx, lz, lu, fov) => ({ x, y: base() + u, z, lx, ly: base() + lu, lz, fov });
  function on() { W.want = { a: 1, b: 0, c: 1 }; Object.assign(W.gate, W.want); W.logOut = true; for (const id of ['s1', 's3', 's4']) W.flow[id].f = W.flow[id].v = 1; W.spin = Math.max(W.spin, 0.8); }
  function people() { const C = k.crowd(30); if (C.list.length) return; HOUSES.forEach((h, i) => { const n = i % 3 === 0 ? 3 : 2; for (let q = 0; q < n; q++) { const a = loc(h, -h.w * 0.1 + (q - 0.8) * 0.8, h.d / 2 + 0.9), to = { x: lerp(VILLAGE.x - 9, a.x, 0.42) + Math.sin(i * 5 + q * 3) * 1.4, z: lerp(VILLAGE.z + 11, a.z, 0.42) + Math.cos(i * 4 + q * 2) * 1.4 }; const c = C.add({ x: a.x, z: a.z, h: h.a, kind: q === 0 ? (i % 2 ? 'man' : 'elder') : 'kid' }); if (c) { c.wait = to; c.at = 2 + i * 0.8 + q * 0.5; } } }); C.face = { x: 1303, z: -884 }; k.crowdT = 0; }
  const three = () => { k.npc('elyakim', { x: 1304.6, z: -885.9, h: 0.5 }, { keep: true }); k.npc('shabtai', { x: 1300.3, z: -884.6, h: 0.9 }, { keep: true }); k.npc('yoni', { x: 1299.6, z: -886.6, h: 1.1 }, { keep: true }); };
  // הכפר נדלק: כללי, ואז מי שסופר. שלושת החלונות האחרונים מחכים ל"שישה, שבעה… שמונה!"
  function count() {
    if (ride) ride.stop();
    k.dialogue(T.lines('count'), { lock: false, cine: false, holdCam: true, shots: { 'm38.34': 'close', 'm38.35': 'close', 'm38.36': 'close', 'm38.37': 'close', 'm38.38': 'close' }, onLine: (id) => { if (id !== 'm38.37') return; all = true; t = 0; k.after(1.5, () => T.hold(cam(1300, -878, 9.5, 1334, -924, 1.5, 58))); }, then: () => { all = true; k.after(0.8, shimon); } });
  }
  function shimon() {
    mode = 'talk'; st.phase = 'talk'; people(); T.stand(YOS); const p = loc(HOUSES[3], -1, HOUSES[3].d / 2 + 1); k.npc('shimon', { x: SH.x + 2.6, z: SH.z - 3.1, h: SH.h }, { keep: true }); void p; three(); k.npc('baruch', { x: 1311.5, z: -884.4, h: -1.9 }, { keep: true });
    k.walk('shimon', [SH], { h: SH.h }); T.hold(cam(1296.5, -879, 2.2, 1309, -890, 1.5, 48)); k.lock(true); k.cinema(true);
    k.after(3.2, () => { k.cinema(false); k.dialogue(s.lines, { shots: { 'm38.39': 'close' }, wide: cam(1298, -878.6, 2.3, 1307, -888, 1.35, 44), then: () => { mode = 'end'; t = 0; } }); });
  }
  return {
    reopen: true, tick(dt) {
      W = world(k); if (!W) return 'hold'; sim(dt); t += dt; if (k._c) { for (const c of k._c.list) if (c.wait && (c.at -= dt) < 0) { const to = c.wait; c.wait = null; k._c.walk(c, [to]); } } k._c = k.crowd(30);
      if (mode === 'go') { evening(E, 19.7); on(); k.lightYosef(true); k.warmFaces(true); if (D && D.talk) { W.litWant.fill(1); lit = 8; shimon(); return 'hold'; } W.litWant = new Array(9).fill(0); W.litWant[8] = 1; mode = 'wheel'; t = 0; k.cinema(true); k.lock(true); T.stand(YOS); lamp(k); T.hold(cam(1299.5, -858, 2.6, 1290.5, -864.5, 1.8, 50)); k.sound('cheer'); }
      else if (mode === 'wheel' && t > 2.6) { mode = 'lit'; t = 0; st.phase = 'lit'; people(); k.crowdT = 0; ride = k.dolly(cam(1292, -872, 7.4, 1322, -918, 1.5, 58), cam(1300, -878, 9.5, 1334, -924, 1.5, 58), 8.5); three(); k.after(3.4, count); k.cinema(true); }
      else if (mode === 'lit') { if (all ? lit < 8 && t > (lit - 4) * 0.55 : lit < 5 && t > 0.5 + lit * 0.7) { W.litWant[lit++] = 1; k.sound('ding'); } }
      else if (mode === 'talk') { while (lit < 8) W.litWant[lit++] = 1; }
      else if (mode === 'end') { E.setFlag('village_lit', true); E.setFlag('north_open', true); if (t > 0.6) return 'done'; }
      if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      return 'hold';
    },
    objective: () => (mode === 'talk' || mode === 'end' ? 'ר׳ שמעון' : 'שמונה חלונות'), target: () => null, save: () => (mode === 'talk' || mode === 'end' ? { talk: 1 } : null),
    exit() { k.lock(false); }, debug: () => ({ mode, lit }),
  };
}
export const STAGES = { m38_meet: seen(meetStage), m38_walk: seen(walkStage), m38_water: seen(waterStage), m38_light: seen(lightStage) };

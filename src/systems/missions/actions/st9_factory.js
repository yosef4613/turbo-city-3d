// m46 "הקו שהשתגע" (פרק 9, מכונה 169): מפעל השוקולד. הידית של המהירות נשברה, והקו מאיץ. שלוש תחנות, כל אחת מהירה יותר:
//   1. הפס — להטות אותו ימינה ושמאלה, כל קוביה לארגז בצבע שלה · 2. היציקה — F בדיוק כשהתבנית מתחת לפיה · 3. האריזה — לתפוס את מה שנופל
// כל טעות נופלת לרצפה, וההר גדל. בסוף מושכים את המתג הראשי: שקט, ולוי השוקולטייר בתוך ההר.
// הכול בחדר האמיתי (city/rooms/choco.js · אולם השוקולד). בלי כישלון של המשימה: תחנה שנפלה מתחילה מחדש, ואחרי פעמיים — לאט יותר.
import * as THREE from 'three';
import { clamp, rand } from './ch56_kit.js';
import { tools, seen, crew as walkers, pic } from './st9_kit.js';
import { showMeter } from './ch34_kit.js';
import { paintedGeo } from '../jobs/careers/crowd.js';

const BELT = { y: 0.93, z: -9.6, x0: -10.3, x1: 2.5 }, POUR = -7.6, HEAP = { x: 5.6, z: -10.8 };
const DARK = 0x4e2611, MILK = 0xb0703c, WHITE = 0xf1e2c2;
const SHOWN = 408, PAPER = [0xb52a22, 0xd9a02c, 0x2f7f5c, 0x35609a];
const CZ = HEAP.z - 2.7; // המישור שבו הקוביות נופלות לאריזה
const STATIONS = ['tilt', 'pour', 'catch'];
const WALK = { tilt: { x: 4.3, z: -8.2 }, pour: { x: -7.6, z: -7.9 }, catch: { x: 5.2, z: -13.4 }, plug: { x: -11.4, z: -8.6 } };
const roomsOf = (E) => { try { return E.api('city').rooms(); } catch { return null; } };

// ---------- קוביות: רשת אחת לכולן (ההר, מה שעף, מה שעל הפס) ----------
// טבלה: לוח שטוח עם פינות קטומות (22 משולשים; למה שמתעופף — 28, עם תחתית). החריצים, הפינות הרכות והברק מצוירים בקוד על בד קטן
const BAR = { w: 0.36, h: 0.075, d: 0.25, c: 0.045 };
function barGeo(under) {
  const { w, h, d, c } = BAR, X = w / 2, Z = d / 2, R = [[-X + c, -Z], [X - c, -Z], [X, -Z + c], [X, Z - c], [X - c, Z], [-X + c, Z], [-X, Z - c], [-X, -Z + c]], P = [], N = [], U = [], v = (x, y, z, n, u, t) => { P.push(x, y, z); N.push(...n); U.push(u, t); }, uv = (q) => [q[0] / w + 0.5, (q[1] / d + 0.5) * 0.86 + 0.14];
  for (const s of under ? [1, -1] : [1]) for (let i = 1; i < 7; i++) for (const q of s > 0 ? [R[0], R[i + 1], R[i]] : [R[0], R[i], R[i + 1]]) v(q[0], s * h / 2, q[1], [0, s, 0], ...uv(q));
  for (let i = 0; i < 8; i++) { const a = R[i], b = R[(i + 1) % 8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L], y = h / 2; for (const [q, t] of [[a, y], [b, y], [b, -y], [a, y], [b, -y], [a, -y]]) v(q[0], t, q[1], n, q === a ? 0.1 : 0.9, t > 0 ? 0.12 : 0.01); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
function barTex(wrap) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 192; c.height = 160; const H = 138; // למטה: פס לדפנות
  g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, 192, 160); const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  if (wrap) { // נייר של המפעל: פס זהב, תווית, וקפלים בקצוות
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 192, H); g.fillStyle = 'rgba(0,0,0,.16)'; for (const x of [10, 16, 174, 180]) g.fillRect(x, 0, 2, H); g.fillStyle = '#ffe7a3'; g.fillRect(34, 0, 9, H); g.fillRect(149, 0, 9, H); g.fillStyle = '#fff8e6'; rr(56, 32, 80, 74, 12); g.fillStyle = '#6b3a1c'; g.font = '800 27px Rubik,Assistant,Heebo,Arial'; g.textAlign = 'center'; g.fillText('קוביה', 96, 79);
  } else { g.fillStyle = '#6f6f6f'; g.fillRect(0, 0, 192, H); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 6 + i * 61, y = 6 + j * 64; g.fillStyle = '#9a9a9a'; rr(x, y, 58, 61, 11); g.fillStyle = '#ffffff'; rr(x + 2, y + 2, 53, 55, 10); g.fillStyle = '#d6d6d6'; rr(x + 8, y + 9, 43, 45, 7); } }
  const q = g.createLinearGradient(0, 0, 192, H); q.addColorStop(0.28, 'rgba(255,255,255,0)'); q.addColorStop(0.42, 'rgba(255,255,255,.42)'); q.addColorStop(0.56, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 192, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function cubes(max, wrap = false, under = false) {
  const g = barGeo(under), t = barTex(wrap), m = new THREE.MeshPhongMaterial({ color: 0xffffff, map: t, specular: 0x4a4038, shininess: 38 }), I = new THREE.InstancedMesh(g, m, max), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  I.frustumCulled = false; I.count = 0; I.setColorAt(0, c.set(0xffffff));
  return { I, put(i, x, y, z, rx, ry, rz, k = 1) { M.compose(p.set(x, y, z), Q.setFromEuler(e.set(rx, ry, rz)), s.setScalar(k)); I.setMatrixAt(i, M); I.instanceMatrix.needsUpdate = true; }, color(i, h) { I.setColorAt(i, c.set(h)); I.instanceColor.needsUpdate = true; }, dispose() { I.removeFromParent(); g.dispose(); t.dispose(); m.dispose(); I.dispose(); } };
}
// ההר: הקוביה ה-i נוחתת על פני חרוט שגדל עם המספר
const heapR = (n) => 0.33 * Math.cbrt(n + 1);

function lineStage(k) {
  const { E, st, s } = k, T = tools(k), RM = roomsOf(E), door = RM && RM.door ? RM.door('choco') : null;
  let R = null, mode = 'go', n = 0, G = null, HP = null, WP = null, FL = null, own = [], heap = 0, want = 0, fails = {}, g = null, tag = '', act = null, crew = [], master = null, u = 0, sayT = 0, rush = 0.45;
  { const d = st.stgData; if (d) { n = clamp(d.n | 0, 0, 3); heap = want = d.heap | 0; fails = d.f || {}; } }
  const rnd = rand(4613), phase = (p) => { mode = p; st.phase = p === 'walk' ? 'w' + n : p; k.dirty(); };
  const down = (a) => !!(E.input && E.input.down(a)), tap = (a) => !!(E.input && E.input.pressed(a));
  const here = () => !!R && RM.inside() && RM.building() === 'choco'; let W9 = null, later = '';

  // ---------- מה שנוסף לאולם ----------
  function build() {
    G = new THREE.Group(); HP = cubes(SHOWN); WP = cubes((SHOWN >> 3) + 1, true); FL = cubes(60, false, true); G.add(HP.I, WP.I, FL.I); const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); own.push(mat);
    const mk = (parts, x, y, z) => { const geo = paintedGeo(parts), m = new THREE.Mesh(geo, mat); own.push(geo); m.position.set(x, y, z); G.add(m); return m; };
    // הפס המוטה בקצה הקו, ושני ארגזים
    G.tilt = mk([[1.0, 0.06, 0.9, 0.5, 0, 0, '#c8ccce'], [1.0, 0.16, 0.05, 0.5, 0.08, 0.46, '#d6a043'], [1.0, 0.16, 0.05, 0.5, 0.08, -0.46, '#d6a043']], 2.55, 0.86, BELT.z);
    G.bins = [[-1.05, '#4e2611', '#d6a043'], [1.05, '#b0703c', '#f3e3c0']].map(([z, c, t]) => mk([[0.9, 0.55, 0.05, 0, 0.28, 0.42, c], [0.9, 0.55, 0.05, 0, 0.28, -0.42, c], [0.05, 0.55, 0.9, 0.42, 0.28, 0, c], [0.05, 0.55, 0.9, -0.42, 0.28, 0, c], [0.86, 0.04, 0.86, 0, 0.03, 0, '#2a1710'], [0.98, 0.07, 0.09, 0, 0.56, 0.44, t], [0.98, 0.07, 0.09, 0, 0.56, -0.44, t], [0.09, 0.07, 0.8, 0.44, 0.56, 0, t], [0.09, 0.07, 0.8, -0.44, 0.56, 0, t]], 3.5, 0, BELT.z + z));
    // תבניות משלנו לתחנת היציקה, והזרם
    G.molds = Array.from({ length: 7 }, () => mk([[0.62, 0.05, 0.46, 0, 0, 0, '#d9dfe3'], [0.62, 0.05, 0.04, 0, 0.05, 0.21, '#aab2b7'], [0.62, 0.05, 0.04, 0, 0.05, -0.21, '#aab2b7'], [0.04, 0.05, 0.46, 0.29, 0.05, 0, '#aab2b7'], [0.04, 0.05, 0.46, -0.29, 0.05, 0, '#aab2b7']], 0, -5, BELT.z));
    G.fill = Array.from({ length: 7 }, () => mk([[0.52, 0.055, 0.38, 0, 0, 0, '#4e2611']], 0, -5, BELT.z)); G.jet = mk([[0.13, 0.5, 0.13, 0, 0, 0, '#5a2d14']], POUR, 1.18, BELT.z); G.jet.visible = false; G.puddle = mk([[1, 0.012, 1, 0, 0, 0, '#4e2611']], POUR, 0.012, BELT.z + 0.95); G.puddle.scale.set(0.01, 1, 0.01);
    // האריזה: שרוול שממנו הכול נופל, וארגז פתוח
    G.spout = mk([[1.1, 0.34, 0.7, 0, 0, 0, '#a62a22'], [0.7, 0.3, 0.5, 0, -0.3, 0, '#d6a043'], [0.12, 1.6, 0.12, 0, 0.9, 0, '#8c9398']], HEAP.x, 3.2, HEAP.z); G.box = mk([[0.95, 0.42, 0.05, 0, 0.2, 0.36, '#c79a62'], [0.95, 0.42, 0.05, 0, 0.2, -0.36, '#d8ac74'], [0.05, 0.42, 0.72, 0.46, 0.2, 0, '#c79a62'], [0.05, 0.42, 0.72, -0.46, 0.2, 0, '#c79a62'], [0.9, 0.04, 0.7, 0, 0.02, 0, '#8a6238'], [0.3, 0.16, 0.055, 0, 0.22, 0.365, '#a62a22']], HEAP.x, -5, HEAP.z);
    // המתג הראשי, על הקיר הדרומי ליד תחילת הקו
    G.plug = mk([[0.8, 1.1, 0.14, 0, 1.45, 0, '#f2c230'], [0.62, 0.92, 0.05, 0, 1.45, -0.08, '#2b3036']], WALK.plug.x, 0, -7.2); G.lever = mk([[0.07, 0.55, 0.07, 0, 0.26, 0, '#c8ccce'], [0.34, 0.1, 0.1, 0, 0.55, 0, '#d23c28']], WALK.plug.x, 1.25, -7.36); G.lever.rotation.x = -0.35;
    { const cg = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, 0.5, 0), cm = new THREE.MeshLambertMaterial({ color: 0x4a2611 }); own.push(cg, cm); G.core = new THREE.Mesh(cg, cm); G.core.position.set(HEAP.x, 0, HEAP.z); G.core.scale.setScalar(0.01); G.add(G.core); }
    R.add(G, { x: 0, y: 0, z: 0, storey: 0, room: 'hall' }); for (let i = 0; i < heap; i++) land(i);
  }
  // רק SHOWN האחרונות מצוירות: הישנות קבורות בפנים, ובמקומן ליבה כהה אחת
  function land(i) {
    const Rn = heapR(i), a = rnd() * 6.283, q = Math.sqrt(0.04 + 0.96 * rnd()) * Rn, y = 0.06 + (Rn - q) * 0.72, s = i % SHOWN, x = HEAP.x + Math.cos(a) * q, z = HEAP.z + Math.sin(a) * q * 0.92, r = [(rnd() - 0.5) * 1.1, rnd() * 6, (rnd() - 0.5) * 1.1], k = 1.1 + rnd() * 0.3;
    if (s % 8 === 3) { const w = s >> 3; HP.put(s, x, -9, z, 0, 0, 0, 0.001); WP.put(w, x, y + 0.03, z, ...r, k * 1.12); WP.color(w, PAPER[(w * 5 + 1) % PAPER.length]); WP.I.count = Math.max(WP.I.count, w + 1); } else { HP.put(s, x, y, z, ...r, k); }
    HP.color(s, [0x74401f, 0x5f3015, 0xb87643, 0x7d4522, 0x693718, WHITE, 0x945629][Math.floor(rnd() * 7)]); HP.I.count = Math.min(SHOWN, i + 1); const c = Math.max(0.01, Rn - 0.5); G.core.scale.set(c, c * 0.74, c * 0.92);
  }
  const spill = (c) => { want = Math.min(540, want + c); };
  // מה שעף באוויר: מקום, מהירות, צבע, ומה קורה כשהוא נוחת
  const fly = []; const toss = (x, y, z, vx, vy, vz, col, end) => { if (fly.length < 58) fly.push({ x, y, z, vx, vy, vz, col, end, a: rnd() * 6 }); };
  function flyStep(dt, items) {
    let i = 0; for (const q of items) { FL.put(i, q.x, q.y, q.z, 0, q.r || 0, 0, 1.15); FL.color(i++, q.col); }
    for (const f of fly.slice()) { f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += dt * 7; if (f.y < 0.12 && f.vy < 0) { fly.splice(fly.indexOf(f), 1); if (f.end) f.end(); continue; } if (i < 60) { FL.put(i, f.x, f.y, f.z, f.a, f.a * 0.7, 0, 1.1); FL.color(i++, f.col); } }
    FL.I.count = i; if (heap < want) { const m = Math.min(want, heap + Math.max(1, Math.ceil((want - heap) * dt * 2.4))); for (; heap < m; heap++) land(heap); }
  }

  // ---------- התחנות ----------
  const cam = { tilt: [{ x: 6.35, y: 2.55, z: BELT.z, fov: 58 }, { x: 1.4, y: 0.75, z: BELT.z }], pour: [{ x: POUR + 0.5, y: 2.05, z: -7.35, fov: 62 }, { x: POUR - 0.25, y: 1.05, z: BELT.z }], catch: [{ x: HEAP.x, y: 2.5, z: -16.6, fov: 58 }, { x: HEAP.x, y: 1.35, z: HEAP.z }] };
  const HIDE = { tilt: { x: 7.8, z: -9.0, yaw: -1.57 }, pour: { x: -5.0, z: -7.7, yaw: -1 }, catch: { x: HEAP.x, z: CZ + 0.62, yaw: 0 } }; // מאחורי המצלמה; באריזה — יוסף מחזיק את הארגז
  const NEED = { tilt: 12, pour: 8, catch: 18 }, MISS = { tilt: 5, pour: 5, catch: 7 };
  function open(id) {
    const f = fails[id] || 0, slow = f >= 2 ? 0.62 : f === 1 ? 0.85 : 1; g = { id, t: 0, hit: 0, miss: 0, v: slow, slow, list: [], next: 0.5, x: HEAP.x, tl: 0, side: 0, pour: 0, jet: 0, count: 1.2 }; R.locked = true; R.goal = null; T.hint([], null);
    R.ch.own = id === 'pour'; if (id === 'pour') for (let i = 0; i < 4; i++) R.props['drip' + i].scale.y = 0.02; G.box.position.y = id === 'catch' ? 0.02 : -5; R.move(HIDE[id], 0); R.shot(cam[id][0], cam[id][1], 1e6); phase('play'); try { E.api('ui').closeBrief(); } catch { /* */ } later = { pour: 'moulds' }[id] || id;
  }
  function good(x, y, z) { g.hit++; R.sfx('ding', { volume: 0.35, rate: 0.9 + g.hit * 0.03 }); g.v = g.slow * (1 + (g.hit / NEED[g.id]) * 1.15); void x; void y; void z; }
  function miss() { g.miss++; spill(6 + g.miss * 2); R.sfx('pop', { volume: 0.5 }); }
  function play(dt) {
    if (later && !k.busy()) { T.say(later); later = ''; }
    g.t += dt; const items = []; if ((g.count -= dt) > 0) { meter(); flyStep(dt, []); return; }
    if (g.id === 'tilt') {
      // הקוביות באות אל המצלמה: כהות לארגז הימני, חלב לשמאלי (ימין על המסך = ‎-z). A/D או החצים
      const tx = (down('right') ? 1 : 0) - (down('left') ? 1 : 0); if (tx) g.side = tx; g.tl += clamp(g.side * 0.42 - g.tl, -dt * 4.5, dt * 4.5); G.tilt.rotation.x = -g.tl;
      if ((g.next -= dt * g.v) <= 0) { g.next = 0.95; g.list.push({ x: -2.2, col: rnd() < 0.5 ? DARK : MILK }); }
      for (const q of g.list.slice()) { const on = q.x < 2.7; q.x += (on ? 1.9 : 1.5) * g.v * dt; if (!on) q.z = (q.z || 0) - Math.sign(g.tl) * Math.abs(g.tl) * 5.2 * dt * g.v; if (q.x > 3.35 || Math.abs(q.z || 0) > 0.5) { g.list.splice(g.list.indexOf(q), 1); const sd = Math.abs(q.z || 0) < 0.18 ? 0 : Math.sign(q.z), okk = sd === (q.col === DARK ? -1 : 1); toss(q.x, 0.98, BELT.z + (q.z || 0), 0.8, 1.2, okk ? sd * 1.5 : sd * 3.4 || (rnd() - 0.5) * 2, q.col, okk ? null : null); if (okk) good(); else miss(); } }
      for (const q of g.list) items.push({ x: q.x, y: BELT.y + 0.1 + (q.x > 2.7 ? Math.sin(g.tl) * (q.z || 0) * -1 : 0), z: BELT.z + (q.z || 0), col: q.col });
    } else if (g.id === 'pour') {
      if ((g.next -= dt * g.v) <= 0) { g.next = 1.05 + rnd() * 0.55; const i = [0, 1, 2, 3, 4, 5, 6].find((j) => !g.list.some((q) => q.i === j)); if (i !== undefined) g.list.push({ i, x: BELT.x0 - 0.2, full: 0, dy: 0 }); }
      const v = 1.05 * g.v; g.jet = Math.max(0, g.jet - dt); if (tap('action')) { E.input.consume('action'); g.jet = 0.3; const q = g.list.find((o) => !o.full && Math.abs(o.x - POUR) < 0.3 / Math.max(0.75, g.slow)); R.sfx('plop', { volume: 0.5 }); if (q) { q.full = 0.01; good(); } else { miss(); G.puddle.scale.x = G.puddle.scale.z = Math.min(1.7, G.puddle.scale.x + 0.3); } }
      for (const q of g.list.slice()) { q.x += v * dt; if (q.full) q.full = Math.min(1, q.full + dt * 4); if (!q.full && q.x > POUR + 0.75 && !q.lost) { q.lost = true; miss(); } if (q.x > -4.6) { g.list.splice(g.list.indexOf(q), 1); } }
      for (let i = 0; i < 7; i++) { const q = g.list.find((o) => o.i === i); G.molds[i].position.set(q ? q.x : 0, q ? BELT.y + 0.02 : -5, BELT.z); G.fill[i].position.set(q ? q.x : 0, q && q.full ? BELT.y + 0.04 + q.full * 0.03 : -5, BELT.z); } G.jet.visible = g.jet > 0;
    } else {
      const tx = (down('left') ? 1 : 0) - (down('right') ? 1 : 0); g.x = clamp(g.x + tx * dt * 4.6, HEAP.x - 2.1, HEAP.x + 2.1); G.box.position.set(g.x, 0.72, CZ); R.st.x = g.x; R.st.z = CZ + 0.62; R.st.yaw = 0; // המצלמה מסתכלת דרומה: ימינה במסך = ‎-x
      if ((g.next -= dt * g.v) <= 0) { g.next = 0.9; const x = HEAP.x + (rnd() - 0.5) * 3.7; g.list.push({ x: HEAP.x, x1: x, y: 2.7, v: 0.4, col: rnd() < 0.6 ? DARK : rnd() < 0.5 ? MILK : WHITE }); }
      for (const q of g.list.slice()) { q.v += 2.6 * g.v * dt; q.y -= q.v * dt; q.x += clamp(q.x1 - q.x, -dt * 3, dt * 3); if (q.y < 1.1 && !q.done) { q.done = true; if (Math.abs(q.x - g.x) < 0.56) { g.list.splice(g.list.indexOf(q), 1); good(); continue; } miss(); } if (q.y < 0.15) g.list.splice(g.list.indexOf(q), 1); }
      for (const q of g.list) items.push({ x: q.x, y: q.y, z: CZ, col: q.col, r: q.y * 3 });
    }
    flyStep(dt, items); meter();
    if (g.hit >= NEED[g.id]) win(); else if (g.miss >= MISS[g.id]) { fails[g.id] = (fails[g.id] || 0) + 1; R.sfx('whoosh', { volume: 0.5 }); spill(24); const id = g.id; close(); phase('walk'); if (!k.busy()) T.say('spill'); k.note(fails[id] >= 2 ? 'עוד פעם, והפעם הקו לאט יותר' : 'עוד פעם, מאותה תחנה'); T.blink(() => { if (here()) { R.move({ ...WALK[id], yaw: Math.PI }, 0); open(id); } }); }
  }
  const LABEL = { tilt: 'קוביות בארגז הנכון', pour: 'תבניות מלאות', catch: 'קוביות באריזה' }, KEYS = { tilt: '→ ← להטות: כהות מימין, חלב משמאל', pour: 'F — כשהתבנית מתחת לפיה', catch: '→ ← להזיז את הארגז' };
  const meter = () => showMeter('line9', { label: `${LABEL[g.id]} · ${g.hit} מתוך ${NEED[g.id]}`, k: g.hit / NEED[g.id], color: g.miss >= MISS[g.id] - 2 ? '#f2b33a' : '#5cc87a', hint: `${KEYS[g.id]} · על הרצפה ${g.miss} מתוך ${MISS[g.id]}` });
  function close() { showMeter('line9', null); g = null; if (here()) { R.ch.own = false; R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); R.locked = false; for (const m of [...G.molds, ...G.fill]) m.position.y = -5; G.jet.visible = false; G.box.position.y = -5; } }
  function win() { const id = g.id; R.sfx('cheer', { volume: 0.4 }); close(); n++; rush = [0.45, 0.7, 1, 1][n]; spill([0, 60, 70, 90][n]); phase('walk'); void id; T.say(n === 1 ? 'faster' : 'spill'); goal(); }

  // ---------- לאן הולכים ----------
  const next = () => (n < 3 ? STATIONS[n] : 'plug');
  function goal() {
    if (!here()) return; const id = next(), at = WALK[id]; R.goal = { x: at.x, z: at.z, storey: 0, label: { tilt: 'קצה הפס', pour: 'ראש היציקה', catch: 'האריזה', plug: 'המתג הראשי' }[id] };
    if (act) R.removeAction(act); act = 'm46_' + id + n; k.roomAction(R, { id: act, room: 'hall', at: [at.x, at.z], r: 1.7, first: true, text: { tilt: 'להשתלט על הפס', pour: 'להשתלט על היציקה', catch: 'לתפוס את מה שנופל', plug: 'למשוך את המתג הראשי' }[id], when: () => mode === 'walk' && !k.busy2, run: () => (id === 'plug' ? plug() : open(id)) }); k.dirty();
  }
  function entered(r) {
    if (W9) W9.hide();
    if (R && R !== r) for (const o of own.splice(0)) o.dispose(); R = r; own = []; fly.length = 0; crew = []; build();
    for (const id of ['cast', 'dip', 'mill']) r.removeAction(id); const lv = r.people.get('master'); master = lv || null; if (lv) lv.d.lines = null;
    for (const [id, x, z] of [['elyakim', 0.4, -10.9], ['yoni', 1.5, -11.3]]) r.addPerson({ id: 'c_' + id, char: id, room: 'hall', at: [x, z, 0] }).then((P) => { if (P) crew.push(P); });
    if (mode === 'go') { phase('walk'); T.say('in'); } else if (mode === 'play') phase('walk'); goal();
  }
  // ---------- הסוף ----------
  function plug() {
    phase('plug'); R.locked = true; R.goal = null; k.cinema(true); R.shot({ x: WALK.plug.x + 1.9, y: 1.9, z: -9.6, fov: 52 }, { x: WALK.plug.x, y: 1.5, z: -7.3 }, 1e6); u = 0.001; k.after(0.9, () => { R.sfx('clank', { volume: 0.9 }); rush = -1; R.ch.fast = 0; });
    k.after(2.2, () => { if (!here()) return; spill(120); if (master) { R.people.place(master, { x: HEAP.x, z: HEAP.z, yaw: 0 }, 'stand'); master.y = 0.16; } crew.forEach((P, i) => P.stand({ x: HEAP.x - 1.9 + i * 3.6, z: HEAP.z - 3.1, yaw: Math.PI * (i ? 1.1 : 0.9) })); R.move({ x: HEAP.x + 0.4, z: HEAP.z - 3.3, yaw: Math.PI }, 0); R.shot({ x: HEAP.x + 0.2, y: 2.3, z: HEAP.z - 6.3, fov: 50 }, { x: HEAP.x, y: 1.2, z: HEAP.z }, 1e6); });
    k.after(4.4, () => k.dialogue(T.lines('stop'), { cam: false, lock: false, then: taste }));
  }
  function taste() { // הטעימה הראשונה של אליקים
    const P = crew.find((q) => q.id === 'c_elyakim' || (q.d && q.d.char === 'elyakim')); if (P) { P.look({ x: HEAP.x - 1.9, z: HEAP.z - 9 }); P.stand({ x: HEAP.x - 1.9, z: HEAP.z - 3.1, yaw: 0 }); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.055), new THREE.MeshLambertMaterial({ color: DARK })); own.push(bar.geometry, bar.material); if (P) { bar.traverse((o) => o.layers.set(RM.layer)); P.give(bar); P.gesture('thanks', 3); }
    R.shot({ x: HEAP.x - 2.05, y: 1.32, z: HEAP.z - 4.75, fov: 36 }, { x: HEAP.x - 1.9, y: 1.12, z: HEAP.z - 3.1 }, 1e6);
    const P9 = pic(k, 'm46'); k.after(3.2, () => P9.color());
    k.after(1.4, () => k.dialogue(T.lines('reveal').concat(T.lines('end')), { cam: false, lock: false, then: () => { phase('end'); T.blink(() => { k.cinema(false); if (here()) { R.locked = false; R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); } mode = 'done'; }); } }));
  }
  return {
    reopen: true, // הנתונים שנשמרו מגיעים אחרי שהבמה נפתחה
    enter() { const off = RM && RM.onEnter ? RM.onEnter('choco', entered) : null; k.onDispose(() => { if (typeof off === 'function') off(); showMeter('line9', null); if (here()) { R.ch.rush = 0; R.ch.own = false; R.locked = false; R.goal = null; R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); if (G) { G.visible = false; } } for (const o of own.splice(0)) o.dispose(); if (HP) HP.dispose(); if (WP) WP.dispose(); if (FL) FL.dispose(); }); phase('go'); W9 = walkers(k); },
    tick(dt) {
      if (mode === 'done' || !door) return 'done';
      if (!here()) { if (R) { R = null; W9.show('elyakim'); W9.show('yoni'); if (g) close(); } if (mode !== 'go') { phase('go'); } return 'hold'; }
      if (R.ch) R.ch.rush += clamp(rush - R.ch.rush, -dt * (rush < 0 ? 3 : 0.7), dt * 0.7);
      if (mode === 'play' && g) play(dt); else if (G) { if (mode === 'walk' && (sayT += dt) > 0.5 && heap === want && n < 3 && want < 70 + n * 90) { sayT = 0; want++; } flyStep(dt, []); }
      if (u > 0 && u < 1) { u = Math.min(1, u + dt / 0.5); G.lever.rotation.x = -0.35 - Math.max(0, u) * 1.9; }
      if (['plug', 'end'].includes(mode) && (k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      return 'hold';
    },
    target: () => (here() || !door ? null : { x: door.x, z: door.z, radius: 2.5, label: 'מפעל השוקולד' }),
    objective: () => (!here() ? 'היכנס למפעל השוקולד' : mode === 'play' && g ? LABEL[g.id] : mode === 'walk' ? { tilt: 'השתלט על הפס, בקצה הקו', pour: 'השתלט על ראש היציקה', catch: 'תפוס את מה שנופל, ליד ההר', plug: 'משוך את המתג הראשי' }[next()] : 'הקו עצר'),
    save: () => ({ n, heap: Math.min(want, 300), f: fails }),
    exit() { T.hint([], null); },
    debug: () => ({ mode, n, heap, next: next(), at: WALK[next()], g: g && { id: g.id, hit: g.hit, miss: g.miss, x: g.x, tl: g.tl, v: g.v, list: g.list.map((q) => ({ x: q.x, y: q.y, x1: q.x1, col: q.col, full: q.full, z: q.z })) }, fails, inn: here(), DARK, POUR }),
  };
}
export const STAGES = { m46_line: seen(lineStage) };

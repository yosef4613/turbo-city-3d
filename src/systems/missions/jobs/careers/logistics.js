// לוגיסטיקה — הובלות גדולות במשאית (רישיון LIC-03). מהמשחק הקודם: 039 MISSION_DEFS M-D4-* / M-E5-* / M-D5-* (230 לדקה, משאית קלה).
// המשאית: הרכב "tow" (משטח פתוח), ועליו מצויר ארגז מטען עם דלת גלילה אמיתית, או מטען כבד עם רצועות. יוצאים מחצר המחסן (yard.js).
//   round — סבב אספקה לשלוש חנויות: פותחים את הדלת האחורית, מוציאים ארגז־ארגז, ורואים את תא המטען מתרוקן;
//   heavy — מטען כבד על משטח פתוח: קושרים שלוש רצועות ונוהגים בעדינות. סיבוב חד או בלימה חזקה — המטען מחליק (רואים), ואפשר לעצור ולהדק;
//   dock  — רוורס מדויק לרציף: מד מרחק, צד וזווית. פריקה, ואז רציף שני להעמסה.
import * as THREE from 'three';
import { addFx, removeFx, groundY, makePerson, LOOKS, headingOf, sceneGroup } from '../fx.js';
import { expectedPay, roadSpot } from '../common.js';
import { curbSpot } from '../delivery.js';
import { heb } from '../../places.js';
import { createYard, GATE, DOCK, SLOT_NAMES } from './yard.js';
import { depotKit, palletGeo, crateGeo, panel, mmss } from './depot_kit.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const quiet = (f) => { try { return f(); } catch { return null; } };
const ROLE = 'logi_truck', LEN = 6.8, REAR = 3.4, DECK = 1.29, FLOOR = 1.36, B0 = -0.88, B1 = 3.34, BW = 2.3, BH = 2.12; // המשטח של tow (trim.js towDeck)
const VARIANTS = [{ id: 'round', name: 'סבב אספקה' }, { id: 'heavy', name: 'מטען כבד' }, { id: 'dock', name: 'רוורס לרציף' }];
const TITLE = { round: 'סבב אספקה', heavy: 'מטען כבד', dock: 'רוורס לרציף' };
const COL = ['#2f7fd1', '#d8402f', '#2f9e5b'];
const YARD_C = { x: 1130, z: 2543 };
const START = { round: { x: 1146, z: 2541, h: Math.PI / 2 }, heavy: { x: 1138, z: 2545, h: Math.PI / 2 }, dock: { x: 1141, z: 2549, h: -Math.PI / 2 } };
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function makeJob(J) {
  const { E, base } = J, dt = J.data || {}, L = dt.lines || {}, r = E.rng(), mode = J.v.id, plan = { mode };
  let dist = 0, time = 300;
  if (mode === 'round') {
    const all = shuffle(r, dt.shops || []).map((s) => ({ ...s, road: roadSpot(E, s.poi, { clear: true }) })).filter((s) => s.road), pick = [];
    for (const s of all) if (pick.length < 3 && pick.every((q) => D(q.road, s.road) > 180)) pick.push(s);
    if (!pick.length) return null;
    let at = { x: GATE.x, z: GATE.z }; plan.stops = [];
    while (pick.length) { pick.sort((a, b) => D(a.road, at) - D(b.road, at)); const s = pick.shift(); dist += D(s.road, at) * 1.35; at = s.road; plan.stops.push({ name: s.name, poi: s.poi, x: s.road.x, z: s.road.z, heading: s.road.heading }); }
    const t = (dt.time && dt.time.round) || { base: 210, perMeter: 0.085 }; time = Math.round((t.base + t.perMeter * dist) / 10) * 10;
  } else if (mode === 'heavy') {
    const c = shuffle(r, dt.heavy || [])[0] || { id: 'generator', name: 'גנרטור', to: ['hospital'] };
    let to = null, poi = null; for (const id of shuffle(r, c.to)) { to = roadSpot(E, id, { clear: true }); if (to) { poi = id; break; } }
    if (!to) return null;
    plan.cargo = { id: c.id, name: c.name }; plan.to = { x: to.x, z: to.z, heading: to.heading, name: J.poiName ? J.poiName(poi) : to.name, poi };
    dist = D(to, GATE) * 1.35; const t = (dt.time && dt.time.heavy) || { base: 130, perMeter: 0.11 }; time = Math.round((t.base + t.perMeter * dist) / 10) * 10;
  } else { plan.docks = shuffle(r, [0, 1, 2]).slice(0, 2); time = (dt.time && dt.time.dock) || 300; }
  const quote = { distance: Math.round(dist), timeLimit: time }, lines = L[mode] || {};
  return {
    ...base, title: `לוגיסטיקה · ${TITLE[mode]}`, giver: mode === 'round' ? 'rivi' : 'yaakov', intro: { kind: 'call', lines: lines.intro || [] },
    steps: [{ id: 'job.logistics.' + mode, type: 'lg_haul', mode, plan, time, cfg: { error: 30, clean: 60, ...(dt.pay || {}) }, objective: `לוגיסטיקה · ${TITLE[mode]}` }],
    quote, reward: { money: expectedPay(E, 'logistics', quote, 750) }, done: [{ do: 'call', lines: lines.done || [] }], fail: { kind: 'call', lines: L.fail || [] },
  };
}

// ---------- מה שעל המשאית ----------
function boxGeo(K) { // ארגז מטען פתוח מאחור (הדלת — רשת נפרדת)
  const g = K.geo(), w = BW / 2, y0 = FLOOR - 0.06, y1 = FLOOR + BH, t = 0.05;
  g.box(0, y0, (B0 + B1) / 2, BW, 0.06, B1 - B0, { cell: 'plank', topCell: 'plank', topCol: '#cdb390', col: '#5a6168', skip: '' });
  for (const s of [-1, 1]) {
    const a = [s * w, FLOOR, s > 0 ? B1 : B0], u = [0, 0, s > 0 ? B0 - B1 : B1 - B0]; g.wall(a, u, BH, { cell: 'corr', col: '#f3f5f6', tile: 2.1, ao: 0.18 });
    g.wall([s * (w - t), FLOOR, s > 0 ? B0 : B1], [0, 0, -u[2]], BH, { cell: 'corr', col: '#c3c9ce', tile: 2.1, ao: 0.4, top: 0.25 }); // הקיר מבפנים
    const x = s * (w + 0.012), zc = (B0 + B1) / 2, q = s > 0 ? [zc + 1.75, zc - 1.75] : [zc - 1.75, zc + 1.75];
    g.quad([x, FLOOR + 0.75, q[0]], [x, FLOOR + 0.75, q[1]], [x, FLOOR + 1.36, q[1]], [x, FLOOR + 1.36, q[0]], { cell: 'sign4' });
    g.quad([x, FLOOR + 0.04, s > 0 ? B1 : B0], [x, FLOOR + 0.04, s > 0 ? B0 : B1], [x, FLOOR + 0.2, s > 0 ? B0 : B1], [x, FLOOR + 0.2, s > 0 ? B1 : B0], { col: '#c8401f' });
    g.box(s * (w - 0.04), FLOOR, B1 - 0.03, 0.1, BH, 0.08, { col: '#8d959c', ao: 0.2, skip: '' });
  }
  g.quad([w, FLOOR, B0], [-w, FLOOR, B0], [-w, y1, B0], [w, y1, B0], { cell: 'corr', col: '#e4e8ea' }); g.quad([-w, FLOOR, B0 + t], [w, FLOOR, B0 + t], [w, y1, B0 + t], [-w, y1, B0 + t], { cell: 'corr', col: '#aab1b7', f: [0.55, 0.55, 0.8, 0.8] });
  g.quad([-w, y1 + t, B1], [w, y1 + t, B1], [w, y1 + t, B0], [-w, y1 + t, B0], { cell: 'corr', col: '#dfe4e7' }); g.quad([-w, y1 - 0.01, B0], [w, y1 - 0.01, B0], [w, y1 - 0.01, B1], [-w, y1 - 0.01, B1], { col: '#8e959b' });
  g.box(0, y1 - 0.13, B1 - 0.03, BW, 0.18, 0.1, { col: '#8d959c', ao: 0, skip: '' }); for (const s of [-1, 1]) g.box(s * 0.98, FLOOR - 0.02, B1 + 0.02, 0.24, 0.1, 0.04, { col: '#d5201f', ao: 0, skip: '' });
  g.quad([-w + 0.12, FLOOR - 0.07, B1 + 0.03], [w - 0.12, FLOOR - 0.07, B1 + 0.03], [w - 0.12, FLOOR + 0.02, B1 + 0.03], [-w + 0.12, FLOOR + 0.02, B1 + 0.03], { cell: 'hazard' });
  return g.build();
}
function doorGeo(K) { const g = K.geo(), w = BW / 2 - 0.09, h = BH - 0.13; g.quad([-w, -h, 0], [w, -h, 0], [w, 0, 0], [-w, 0, 0], { cell: 'shutter', col: '#eef1f3' }); g.quad([w, -h, -0.03], [-w, -h, -0.03], [-w, 0, -0.03], [w, 0, -0.03], { cell: 'shutter', col: '#98a0a7' }); g.box(0, -h, 0, w * 2, 0.09, 0.05, { col: '#c8401f', ao: 0, skip: '' }); return g.build(); }
function cargoGeo(K, id) { // הראשית: מרכז התחתית. מידות: עד 1.7 × 1.5 × 2.6
  const g = K.geo();
  for (const z of [-0.95, 0, 0.95]) g.box(0, 0, z, 1.7, 0.12, 0.16, { cell: 'plank', col: '#b99667', ao: 0.2, skip: '' });
  if (id === 'drum') { // תוף כבלים שוכב על צידו: שני גלגלי עץ וביניהם הכבל
    const ring = (x, r, w, n, col, cap, cell) => { for (let i = 0; i < n; i++) { const P = (k, s) => { const t = (k / n) * Math.PI * 2; return [x + (s * w) / 2, 0.92 + Math.cos(t) * r, Math.sin(t) * r]; }, f = [i + 1, i].map((k) => 0.7 + 0.3 * Math.cos((k / n) * Math.PI * 2)); g.quad(P(i + 1, -1), P(i + 1, 1), P(i, 1), P(i, -1), { col, f: [f[0], f[0], f[1], f[1]] }); for (const s of [1, -1]) { const c = [x + (s * w) / 2, 0.92, 0]; g.quad(c, s > 0 ? P(i, s) : P(i + 1, s), s > 0 ? P(i + 1, s) : P(i, s), c, { col: cap, cell }); } } };
    for (const s of [-1, 1]) { ring(s * 0.66, 0.8, 0.1, 22, '#c79c64', '#d9b27c'); ring(s * 0.72, 0.17, 0.04, 10, '#24272c', '#24272c'); for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; g.box(s * 0.72, 0.92 + Math.cos(t) * 0.5 - 0.03, Math.sin(t) * 0.5, 0.03, 0.06, 0.06, { col: '#5a6168', ao: 0, skip: '' }); } }
    for (let k = 0; k < 7; k++) ring(-0.52 + k * 0.173, 0.62, 0.165, 18, k % 2 ? '#1f2a38' : '#2b394b', '#1f2a38');
    for (const z of [-0.72, 0.72]) g.box(0, 0.12, z, 1.5, 0.22, 0.2, { cell: 'plank', col: '#a7814f', skip: '' });
  } else if (id === 'pipes') {
    const R = 0.19, pipe = (x, y) => { for (let i = 0; i < 10; i++) { const P = (k, z, r = R) => { const t = (k / 10) * Math.PI * 2; return [x + Math.sin(t) * r, y + Math.cos(t) * r, z]; }, f = [i, i + 1].map((k) => 0.66 + 0.34 * Math.cos((k / 10) * Math.PI * 2)); g.quad(P(i, 1.3), P(i + 1, 1.3), P(i + 1, -1.3), P(i, -1.3), { col: '#9fb0bd', f: [f[0], f[1], f[1], f[0]] }); for (const z of [1.3, -1.3]) { const q = [P(i, z), P(i + 1, z), P(i + 1, z, R * 0.76), P(i, z, R * 0.76)]; g.quad(...(z > 0 ? [q[1], q[0], q[3], q[2]] : q), { col: '#dfe6ea' }); const c = [x, y, z - Math.sign(z) * 0.02], a = P(i, z - Math.sign(z) * 0.02, R * 0.76), b = P(i + 1, z - Math.sign(z) * 0.02, R * 0.76); g.quad(c, z > 0 ? b : a, z > 0 ? a : b, c, { col: '#15181c' }); } } };
    [4, 3, 2].forEach((n, j) => { for (let i = 0; i < n; i++) pipe((i - (n - 1) / 2) * 0.4, 0.32 + j * 0.345); });
  } else { // גנרטור: תיבה צהובה עם רשתות, לוח בקרה ומפלט
    g.box(0, 0.12, 0, 1.5, 0.2, 2.5, { col: '#24272c', skip: '' }); g.box(0, 0.32, 0, 1.4, 1.1, 2.4, { col: '#e9a51a', ao: 0.35, skip: '' }); g.box(0, 1.42, 0, 1.48, 0.07, 2.48, { col: '#c98a10', ao: 0, skip: '' });
    for (const s of [-1, 1]) { const x = s * 0.71; for (const z of [-0.65, 0.2]) g.box(x, 0.5, z, 0.015, 0.7, 0.66, { cell: 'grille', ao: 0, skip: '' }); const q = s > 0 ? [1.1, 0.62] : [0.62, 1.1]; g.quad([s * 0.712, 0.62, q[0]], [s * 0.712, 0.62, q[1]], [s * 0.712, 0.88, q[1]], [s * 0.712, 0.88, q[0]], { cell: 'fragile' }); }
    for (const s of [1, -1]) g.quad([-0.5 * s, 0.55, 1.208 * s], [0.5 * s, 0.55, 1.208 * s], [0.5 * s, 1.15, 1.208 * s], [-0.5 * s, 1.15, 1.208 * s], { cell: 'grille' });
    g.cyl(0.4, 1.49, -0.8, 0.06, 0.06, 0.32, 10, { col: '#5a6168' }); for (const z of [-0.9, 0.9]) g.strut([-0.2, 1.52, z], [0.2, 1.52, z], 0.03, { col: '#24272c' });
  }
  return g.build();
}
const PROFILE = { generator: [[0.76, 1.42], [0.6, 1.53]], drum: [[0.72, 1.05], [0.6, 1.72]], pipes: [[0.8, 0.5], [0.24, 1.24]] };
const STRAP_Z = { generator: [-0.8, 0, 0.8], drum: [-0.55, 0, 0.55], pipes: [-0.9, 0, 0.9] };
function strapGeo(K, id, z) { // רצועה כתומה מקצה לקצה מעל המטען, עם מותחן
  const g = K.geo(), [[wx, wy], [tx, ty0]] = PROFILE[id] || PROFILE.generator, ty = id === 'drum' ? 0.95 + Math.sqrt(Math.max(0, 0.82 * 0.82 - z * z)) : ty0, o = { cell: 'tape', ends: false }, e = 1.12;
  const P = [[-e, -0.06], [-wx - 0.03, wy], [-tx, ty + 0.02], [tx, ty + 0.02], [wx + 0.03, wy], [e, -0.06]];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = 0.045; const q = [[a[0], a[1], z + w], [b[0], b[1], z + w], [b[0], b[1], z - w], [a[0], a[1], z - w]]; g.quad(...q, { ...o, n: [nx, ny, 0] && [[nx, ny, 0], [nx, ny, 0], [nx, ny, 0], [nx, ny, 0]] }); g.quad(q[3], q[2], q[1], q[0], o); }
  for (const s of [-1, 1]) { g.box(s * e, -0.12, z, 0.05, 0.12, 0.12, { col: '#24272c', skip: '' }); g.box(s * (e - (e - wx) * 0.35), wy * 0.32 - 0.06, z, 0.09, 0.16, 0.13, { col: '#8c959c', skip: '' }); }
  return g.build();
}

/** מה שמצויר על המשאית: root עוקב אחרי הרכב. mesh(geo) מוסיף */
function truckRig(E, K, vid) {
  const root = sceneGroup(E, 'logi-truck'), V = E.api('vehicles'), S = { open: 0, want: 0 };
  const add = (geo, sh) => { const m = new THREE.Mesh(geo, K.mat); m.castShadow = !!sh; m.userData.own = [geo]; root.add(m); return m; };
  const ticks = [];
  const fx = addFx({ frame(dt) { const o = V.object3d(vid); if (o) { root.position.copy(o.position); root.quaternion.copy(o.quaternion); } S.open += clamp(S.want - S.open, -dt * 0.9, dt * 0.9); if (S.door) S.door.scale.y = Math.max(0.05, 1 - S.open * 0.94); for (const f of ticks) f(dt); } });
  return {
    root, add, ticks, get open() { return S.open; }, door(on) { if (S.want !== (on ? 1 : 0)) { S.want = on ? 1 : 0; E.play('motor'); } },
    box() { add(boxGeo(K), true); S.door = add(doorGeo(K)); S.door.position.set(0, FLOOR + BH - 0.13, B1 + 0.005); },
    dispose() { removeFx(fx); root.userData.dispose(); },
  };
}

// ---------- עזרים לנהיגה ----------
const at = (v, lx, lz) => ({ x: v.x + Math.cos(v.heading) * lx - Math.sin(v.heading) * lz, z: v.z + Math.sin(v.heading) * lx + Math.cos(v.heading) * lz });
const prompt = (st, E, h) => { const k = h ? h.text + '|' + h.ok : ''; if (k === st.pk) return; st.pk = k; quiet(() => E.api('ui').prompt(h ? { keys: h.ok ? ['F'] : [], text: h.text.replace(/^F — /, ''), small: true } : null)); };
const pose = (E, kind, prop) => quiet(() => E.api('player').setAction(kind, { prop: prop || null }));
function mistake(M, st, E, s, text) { st.err++; E.play('crash'); E.notify(`${text} · קנס ₪${s.cfg.error}`, { kind: 'warn', now: true }); E.stepChanged(M); }
const near = (E, q, r) => { const p = E.pos(); return p.mode === 'foot' && D(p, q) < r; };
function go(M, st, E, ph, req) { st.phase = ph; st.req = req || null; st.pt = 0; prompt(st, E, null); E.stepChanged(M); }
const IN = { role: ROLE };

const MODES = {
  // ----- סבב אספקה -----
  round: {
    build(M, s, st) {
      st.rig.box(); st.i = 0; st.crates = [];
      s.plan.stops.forEach((q, i) => { const g = crateGeo(st.K, 0.56, 0.44, 0.46, { color: COL[i], label: String(i + 1) }); st.own.push(g); for (const x of [-0.5, 0.5]) { const m = new THREE.Mesh(g, st.K.mat); m.position.set(x, FLOOR, B1 - 0.55 - i * 0.85); m.rotation.y = x * 0.12; st.rig.root.add(m); st.crates.push({ stop: i, m, geo: g, st: 'truck' }); } });
      st.hold = null;
    },
    start(M, s, st, E) { go(M, st, E, 'drive', IN); },
    // נקודת הקבלה של החנות: על המדרכה ליד המקום — משטח עץ, ובעל החנות מחכה
    point(st, s, E) {
      const q = s.plan.stops[st.i]; if (st.pt0 && st.pt0.i === st.i) return st.pt0;
      const c = curbSpot(E, q, 2.6), y = groundY(E, c.x, c.z), g = sceneGroup(E, 'logi-shop'), b = palletGeo(st.K, { kind: 'empty' }), m = new THREE.Mesh(b.geo, st.K.mat);
      m.position.set(c.x, y, c.z); m.rotation.y = -c.h; m.userData.own = [b.geo]; g.add(m);
      const o = { i: st.i, x: c.x, z: c.z, h: c.h, y, g, put: 0, P: null }; st.pt0 = o; st.points.push(o);
      const px = c.x + Math.cos(c.h) * 1.3, pz = c.z + Math.sin(c.h) * 1.3;
      makePerson(LOOKS[['man', 'driver', 'youth'][st.i % 3]], 21 + st.i).then((P) => { if (!P) return; if (st.gone) { P.dispose(); return; } o.P = P; P.root.position.set(px, groundY(E, px, pz), pz); P.root.rotation.y = -c.h; g.add(P.root); });
      return o;
    },
    tick(M, s, st, E) {
      const v = st.v, q = s.plan.stops[st.i], pt = D(v, q) < 160 ? MODES.round.point(st, s, E) : null;
      if (st.phase === 'drive') { st.rig.door(false); if (pt && D(v, pt) < 17 && Math.abs(v.kmh) < 3) { go(M, st, E, 'unload', { foot: true, target: null }); st.req = null; E.stepChanged(M); } return null; }
      const left = st.crates.filter((c) => c.stop === st.i && c.st !== 'done');
      if (!left.length) { st.i++; st.pt0 = null; st.rig.door(false); if (st.i >= s.plan.stops.length) return 'done'; E.notify(`${q.name} ✓ — לחנות הבאה`, { kind: 'ok' }); E.play('level'); go(M, st, E, 'drive', IN); return null; }
      if (st.phase === 'unload' && E.pos().vid === st.vid && D(v, pt || q) > 26 && !st.hold) go(M, st, E, 'drive', IN); // נסע משם
      return null;
    },
    hint(st, s, E) {
      if (st.phase !== 'unload') return null;
      const p = E.pos(); if (p.mode !== 'foot') return { text: 'צא מהמשאית (E) ופתח את הדלת האחורית' };
      const back = at(st.v, 0, REAR + 0.9), pt = st.pt0;
      if (st.hold) return pt && near(E, pt, 2.2) ? { ok: true, text: 'F — הנח את הארגז על המשטח' } : { text: `סחוב את הארגז אל ${s.plan.stops[st.i].name}` };
      if (!near(E, back, 2.2)) return null;
      return st.rig.open < 0.6 ? { ok: true, text: 'F — פתח את הדלת האחורית' } : { ok: true, text: `F — קח ארגז של חנות ${st.i + 1}` };
    },
    press(M, s, st, E) {
      const h = MODES.round.hint(st, s, E); if (!h || !h.ok) return false;
      if (st.hold) {
        const c = st.hold, pt = st.pt0, m = c.m; pose(E, null); pt.g.add(m); m.position.set(pt.x + Math.cos(pt.h) * (pt.put ? 0.29 : -0.29), pt.y + 0.13, pt.z + Math.sin(pt.h) * (pt.put ? 0.29 : -0.29)); m.rotation.set(0, -pt.h, 0); pt.put++;
        c.st = 'done'; st.hold = null; E.play('place'); if (pt.P) pt.P.set('wave');
      } else if (st.rig.open < 0.6) st.rig.door(true); else {
        const c = st.crates.find((q) => q.stop === st.i && q.st === 'truck'); if (!c) return false;
        c.st = 'hand'; st.hold = c; c.m.removeFromParent(); c.m.position.set(0, 0, 0); c.m.rotation.set(0, 0, 0); pose(E, 'carry', c.m); E.play('pickup');
      }
      E.stepChanged(M); return true;
    },
    goal(st, s) { const q = s.plan.stops[st.i]; if (!q) return 'הסבב הושלם'; return st.phase === 'drive' ? `סע אל ${q.name} ועצור ליד נקודת הקבלה (${st.i + 1}/${s.plan.stops.length})` : st.hold ? `הבא את הארגז אל נקודת הקבלה — ${q.name}` : `פרוק ${heb('ל', q.name)}: ארגזים מספר ${st.i + 1} מהדלת האחורית (F)`; },
    target(st, s) { const q = s.plan.stops[st.i]; if (!q) return null; if (st.phase === 'drive') return st.pt0 ? { x: st.pt0.x, z: st.pt0.z, radius: 12, label: q.name } : { x: q.x, z: q.z, radius: 15, label: q.name }; return st.hold ? { x: st.pt0.x, z: st.pt0.z, radius: 1.8, label: 'נקודת הקבלה' } : { ...at(st.v, 0, REAR + 0.9), radius: 1.6, label: 'הדלת האחורית' }; },
    panel: (st, s) => ({ rows: s.plan.stops.map((q, i) => { const n = st.crates.filter((c) => c.stop === i && c.st === 'done').length; return { text: `${i + 1} · ${q.name}`, right: `${n}/2`, color: COL[i], ok: n === 2, on: i === st.i }; }), meters: [{ name: 'בתא המטען', text: `${st.crates.filter((c) => c.st === 'truck').length} ארגזים`, k: st.crates.filter((c) => c.st === 'truck').length / st.crates.length, color: '#f2b81e' }] }),
  },
  // ----- מטען כבד -----
  heavy: {
    build(M, s, st) {
      const id = s.plan.cargo.id; st.load = st.rig.add(cargoGeo(st.K, id), true); st.cz = 1.15; st.off = { x: 0, z: 0, g: 0 }; st.tight = 1; st.load.position.set(0, DECK, st.cz);
      st.straps = STRAP_Z[id].map((z, i) => { const m = st.rig.add(strapGeo(st.K, id, z)); m.position.set(0, DECK, st.cz); m.visible = false; return { m, z, side: i % 2 ? 1 : -1, on: false }; });
      st.a = { lat: 0, lon: 0, v: 0, h: null };
      st.rig.ticks.push(() => { if (st.drop) return; st.load.position.set(st.off.x, DECK, st.cz + st.off.z); st.load.rotation.set(0, st.off.x * 0.22, -st.off.x * 0.08); for (const q of st.straps) { q.m.rotation.z = -st.off.x * 0.2; q.m.position.z = st.cz + st.off.z * 0.4; } });
    },
    start(M, s, st, E) { go(M, st, E, 'strap', { foot: true }); },
    next: (st) => st.straps.find((q) => !q.on) || (st.tight < 0.75 || Math.abs(st.off.x) + Math.abs(st.off.z) > 0.16 ? st.straps[1] : null),
    spot: (st, q) => at(st.v, q.side * (BW / 2 + 0.65), st.cz + q.z),
    tick(M, s, st, E, dt) {
      const v = st.v;
      if (st.work) { st.work.t += dt; if (st.work.t > 1.5) { const q = st.work.q; st.work = null; pose(E, null); quiet(() => E.api('player').setControlEnabled(true)); if (st.phase === 'fix') { st.tight = 1; st.off.x *= 0.35; st.off.z *= 0.35; E.notify('הרצועות מהודקות שוב', { kind: 'ok', now: true }); go(M, st, E, 'drive', IN); } else { q.on = q.m.visible = true; if (st.straps.every((k) => k.on)) { E.notify('שלוש רצועות — המטען קשור. סע בעדינות', { kind: 'ok' }); go(M, st, E, 'drive', IN); } } E.play('clank'); E.stepChanged(M); } return null; }
      if (st.phase === 'drop') { st.dt = (st.dt || 0) + dt; MODES.heavy.slideOff(st, E); return st.dt > 4.2 ? 'done' : null; }
      if (st.phase !== 'drive') return null;
      // המטען מחליק כשהתאוצה (לצד או לאורך) גדולה ממה שהרצועות מחזיקות
      const sp = v.speed, a = st.a, k = Math.min(1, dt * 5); if (a.h == null || Math.abs(wrap(v.heading - a.h)) > 0.08 || Math.abs(sp - a.v) > 1.5) { a.h = v.heading; a.v = sp; } // (קפיצה: הצבה מחדש של הרכב, לא נהיגה)
      a.lat += (clamp((wrap(v.heading - a.h) / dt) * sp, -12, 12) - a.lat) * k; a.lon += (clamp((sp - a.v) / dt, -12, 12) - a.lon) * k; a.h = v.heading; a.v = sp;
      const hold = 2.7 + 1.1 * st.tight, lon = a.lon * (a.lon * sp > 0 ? 0.55 : 0.85), g = Math.hypot(a.lat, lon) || 1e-6, ex = g - hold;
      if (ex > 0 && Math.abs(sp) > 1.5) {
        const m = Math.min(ex, 4) * 0.085 * dt; st.off.x += (-a.lat / g) * m; st.off.z += (lon / g) * m; st.tight = Math.max(0, st.tight - ex * 0.05 * dt);
        if ((st.sq = (st.sq || 0) - dt) <= 0) { st.sq = 1.1; E.play('clank'); if (!st.warned) { st.warned = true; E.notify('המטען מחליק! האט לפני סיבובים', { kind: 'warn', now: true }); } }
      } else if (ex < -1.5) st.warned = false;
      const o = Math.hypot(st.off.x, st.off.z); st.slip = clamp(o / 0.55, 0, 1);
      if (st.slip >= 1) { E.notify('המטען נשמט מהרצועות', { kind: 'warn', now: true }); return { fail: 'damage' }; }
      if (st.slip > 0.5 && !st.half) { st.half = true; mistake(M, st, E, s, 'המטען זז יותר מדי — עצור והדק את הרצועות'); }
      if (D(v, s.plan.to) < 15 && Math.abs(v.kmh) < 3) { E.play('checkpoint'); go(M, st, E, 'free', { foot: true }); }
      return null;
    },
    slideOff(st, E) { // המטען יורד מאחור אל הקרקע
      if (!st.drop) { st.drop = true; st.gy = groundY(E, at(st.v, 0, REAR + 1.9).x, at(st.v, 0, REAR + 1.9).z) - (st.v.y || 0); }
      const t = clamp(st.dt / 3.6, 0, 1), e = t * t * (3 - 2 * t), z0 = st.cz + st.off.z, z = z0 + (REAR + 2.3 - z0) * e, over = clamp((z - REAR + 0.9) / 2.2, 0, 1); st.load.position.set(st.off.x * (1 - e), DECK + (st.gy - DECK) * over, z); st.load.rotation.set(Math.sin(over * Math.PI) * 0.34, 0, 0);
    },
    hint(st, s, E) {
      if (st.work) return { text: 'מהדק את הרצועה…' };
      const p = E.pos();
      if (st.phase === 'strap' || st.phase === 'fix') { const q = MODES.heavy.next(st) || st.straps[1]; return near(E, MODES.heavy.spot(st, q), 1.7) ? { ok: true, text: st.phase === 'fix' ? 'F — הדק שוב את הרצועות' : `F — קשור רצועה ${st.straps.indexOf(q) + 1}` } : null; }
      if (st.phase === 'drive' && p.vid === st.vid && Math.abs(st.v.kmh) < 2 && st.slip > 0.28) return { ok: true, text: 'F — לצאת ולהדק את הרצועות' };
      if (st.phase === 'free') return near(E, at(st.v, 0, REAR + 0.9), 2.4) ? { ok: true, text: 'F — שחרר את הרצועות והורד את המטען' } : null;
      return null;
    },
    press(M, s, st, E) {
      const h = MODES.heavy.hint(st, s, E); if (!h || !h.ok) return false;
      if (st.phase === 'drive') { quiet(() => E.api('player').exit()); go(M, st, E, 'fix', { foot: true }); return true; }
      if (st.phase === 'free') { for (const q of st.straps) q.m.visible = false; const p = at(st.v, -3.2, REAR + 1); quiet(() => E.api('player').teleport(p.x, p.z, headingOf(st.v.x - p.x, st.v.z - p.z))); E.play('clank'); go(M, st, E, 'drop'); return true; }
      const q = MODES.heavy.next(st) || st.straps[1], v = st.v; st.work = { q, t: 0 };
      quiet(() => { const P = E.api('player'), p = MODES.heavy.spot(st, q); P.teleport(p.x, p.z, v.heading - q.side * (Math.PI / 2)); P.setControlEnabled(false); }); pose(E, 'pull'); E.play('gearShift'); return true;
    },
    goal(st, s) { const n = s.plan.cargo.name; return st.phase === 'strap' ? `קשור את המטען (${n}) בשלוש רצועות — ${st.straps.filter((q) => q.on).length}/3 (F)` : st.phase === 'fix' ? 'גש לצד המשאית והדק שוב את הרצועות (F)' : st.phase === 'drive' ? (st.slip > 0.28 ? 'המטען זז! עצור ולחץ F כדי להדק' : `הובל את המטען אל ${s.plan.to.name} — סיבובים רחבים ובלימה מוקדמת`) : st.phase === 'free' ? 'צא מהמשאית וגש אל אחורי המשטח (F)' : 'המטען יורד לקרקע…'; },
    target(st, s) { if (st.phase === 'drive') return { ...s.plan.to, radius: 12, label: s.plan.to.name }; if (st.phase === 'free') return { ...at(st.v, 0, REAR + 0.9), radius: 1.8, label: 'אחורי המשאית' }; if (st.phase === 'drop') return null; return { ...MODES.heavy.spot(st, MODES.heavy.next(st) || st.straps[1]), radius: 1.3, label: 'הרצועה' }; },
    panel: (st) => ({ rows: st.straps.map((q, i) => ({ text: `רצועה ${i + 1}`, ok: q.on })), meters: [{ name: 'המטען זז', text: `${Math.round((st.slip || 0) * 55)} ס״מ`, k: st.slip || 0, color: st.slip > 0.5 ? '#ff5e4e' : st.slip > 0.25 ? '#f2b81e' : '#4cd17b' }, { name: 'הרצועות', text: `${Math.round(st.tight * 100)}%`, k: st.straps.some((q) => q.on) ? st.tight : 0 }] }),
  },
  // ----- רוורס לרציף -----
  dock: {
    build(M, s, st) {
      st.rig.box(); st.i = 0; st.pal = []; st.moves = [];
      const geos = [0, 1].map((k) => palletGeo(st.K, { color: COL[k], kind: k ? 'carton' : 'wrap', h: 0.95 }).geo); st.own.push(...geos);
      for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(geos[k % 2], st.K.mat); m.position.set(k % 2 ? 0.56 : -0.56, FLOOR, B1 - 0.75 - (k >> 1) * 1.35); st.rig.root.add(m); st.pal.push({ m }); }
      s.plan.docks.forEach((d, i) => { const o = st.Y.person(1098.4, DOCK.z[d] + 1.9, Math.PI / 2, i ? 'driver' : 'worker', 8 + i), pl = o.place; o.place = () => { pl(); if (o.P) o.P.root.position.y = st.Y.G + DOCK.h; }; }); // עובד על כל רציף
      // הסחורה להעמסה כבר מחכה על הרציף השני
      const bg = [2, 0].map((k) => palletGeo(st.K, { color: COL[k], kind: k ? 'carton' : 'drums', h: 0.9 }).geo), z = DOCK.z[s.plan.docks[1]]; st.own.push(...bg);
      st.next = [0, 1, 2, 3].map((k) => { const m = new THREE.Mesh(bg[k % 2], st.K.mat); m.position.set(1099.4 - (k >> 1) * 1.35, st.Y.G + DOCK.h, z + (k % 2 ? -0.56 : 0.56)); st.Y.root.add(m); return { m }; });
    },
    start(M, s, st, E) { go(M, st, E, 'park', IN); },
    // המרחק של אחורי המשאית מהרציף, הסטייה לצד והזווית
    read(st, s) { const v = st.v, r = at(v, 0, REAR), z = DOCK.z[s.plan.docks[st.i]]; return { dist: Math.max(0, r.x - DOCK.x), lat: r.z - z, ang: wrap(v.heading - Math.PI / 2) }; },
    tick(M, s, st, E, dt) {
      const m = MODES.dock.read(st, s), v = st.v; st.m = m;
      // מכה ברציף: הגענו לגומי מהר מדי (vehicles מדווח רק על מכות מ-11 קמ"ש)
      if (st.phase === 'park' && m.dist < 0.25 && (st.pv || 0) < -1.4 && v.speed > -0.7 && M.t - (st.lastHit || -9) > 1.5) { st.lastHit = M.t; st.hits++; st.dmg += 6; mistake(M, st, E, s, 'מכה ברציף — לאט יותר בסוף'); }
      st.pv = v.speed;
      if (st.phase === 'park') {
        st.rig.door(m.dist < 2 && Math.abs(v.kmh) < 1);
        if (st.away) { if (m.dist > 7) { st.away = false; E.stepChanged(M); } return null; }
        const on = Math.abs(m.ang) < 0.6 && Math.abs(m.lat) < 3 && m.dist < 9; // צפצוף חיישן: ככל שקרוב — מהר יותר
        if (on && v.speed < -0.1 && (st.beep = (st.beep || 0) - dt) <= 0) { st.beep = clamp(m.dist * 0.16, 0.12, 1); E.play('click'); }
        const ok = m.dist < 0.6 && Math.abs(m.lat) < 0.5 && Math.abs(m.ang) < 0.12; st.good = ok;
        if (ok && Math.abs(v.speed) < 0.12) { st.hold = (st.hold || 0) + dt; if (st.hold > 0.6) { st.hold = 0; const q = Math.round(100 - Math.abs(m.lat) * 60 - Math.abs(m.ang) * 180); E.flash(`דיוק ${q}%`, 1500); E.play('level'); go(M, st, E, 'move'); st.mt = 0; MODES.dock.plan(st, s); } } else st.hold = 0;
        return null;
      }
      st.mt += dt; st.rig.door(true); let all = true;
      for (const q of st.moves) { const k = clamp((st.mt - q.t0) / 1.6, 0, 1), e = k * k * (3 - 2 * k); if (k < 1) all = false; if (k <= 0) continue; if (!q.s) { q.s = true; if (q.out) st.Y.root.attach(q.m); else st.Y.root.attach(q.m); E.play('place'); } q.m.position.lerpVectors(q.a, q.b, e); }
      if (!all) return null;
      if (st.i === 0) { st.i = 1; st.away = true; E.notify(`הרציף ריק — עכשיו להעמסה ברציף ${s.plan.docks[1] + 1}`, { kind: 'ok' }); st.pal = st.next; st.rig.door(false); go(M, st, E, 'park', IN); return null; }
      for (const q of st.pal) st.rig.root.attach(q.m); st.rig.door(false); return 'done';
    },
    plan(st, s) { // מהארגז אל הרציף (או להפך), אחד אחרי השני
      const z = DOCK.z[s.plan.docks[st.i]], y = st.Y.G + DOCK.h, r = st.rig.root; r.updateMatrixWorld(true); st.Y.root.updateMatrixWorld(true);
      st.moves = st.pal.map((q, k) => { const lane = k % 2 ? 0.56 : -0.56, deep = k >> 1, inn = new THREE.Vector3(lane, FLOOR, B1 - 0.75 - (st.i ? 1 - deep : deep) * 1.35).applyMatrix4(r.matrixWorld), outp = new THREE.Vector3(1099.4 - (st.i ? deep : 1 - deep) * 1.35, y, z - lane); return { m: q.m, out: !st.i, t0: 0.9 + k * 0.75, a: st.i ? q.m.position.clone() : inn, b: st.i ? inn : outp }; });
    },
    hint: () => null, press: () => false,
    goal(st, s) { const n = s.plan.docks[st.i] + 1, m = st.m; if (st.phase === 'move') return st.i ? 'מעמיסים… אל תזוז' : 'מפרקים… אל תזוז'; if (st.away) return `צא מהרציף, ואז רוורס אל רציף ${n}`; if (st.good) return 'בול! עצור במקום'; return m && m.dist < 9 && Math.abs(m.lat) < 3 && Math.abs(m.ang) > 0.12 ? `יישר את המשאית מול רציף ${n}` : `רוורס (S) אל רציף ${n}, עד הגומי, לאט — Q מבט אחורה`; },
    target: (st, s) => (st.phase === 'move' ? null : { x: DOCK.x + 2.2, z: DOCK.z[s.plan.docks[st.i]], radius: 2, label: `רציף ${s.plan.docks[st.i] + 1}` }),
    panel(st) { const m = st.m || { dist: 20, lat: 0, ang: 0 }, side = Math.abs(m.lat), a = Math.abs(m.ang) * 57.3; return { rows: [{ text: 'פריקה', ok: st.i > 0, on: st.i === 0 }, { text: 'העמסה', on: st.i === 1 }], meters: [{ name: 'מרחק מהרציף', text: `${m.dist.toFixed(1)} מ׳`, k: 1 - m.dist / 10, color: m.dist < 0.6 ? '#4cd17b' : m.dist < 2 ? '#ff8a3d' : '#f2b81e' }, { name: 'סטייה לצד', text: side < 0.5 ? '✓' : `${side.toFixed(1)} מ׳`, k: 1 - side / 3, color: side < 0.5 ? '#4cd17b' : '#f2b81e' }, { name: 'זווית', text: a < 7 ? '✓' : `${Math.round(a)}°`, k: 1 - a / 45, color: a < 7 ? '#4cd17b' : '#f2b81e' }] }; },
  },
};

// ---------- השלב ----------
const haul = {
  enter(M, s, st, E) {
    Object.assign(st, { phase: 'go', mode: s.mode, err: 0, dmg: 0, hits: 0, req: null, t0: null, own: [], points: [], slip: 0, pk: '' });
    st.K = depotKit([...SLOT_NAMES, 'רציף 1', 'רציף 2', 'רציף 3', '1', '2', '3']); st.Y = createYard(E, st.K); st.Y.root.userData.st = st; // userData.st — לבדיקות
  },
  setup(M, s, st, E) {
    if (st.built) return true;
    if (!st.Y.build()) return false;
    const V = E.api('vehicles'), q = START[s.mode];
    st.vid = V.spawn('tow', { x: q.x, z: q.z, heading: q.h }, { driver: 'none', color: '#f1f1ee' }); M.vehicles[ROLE] = st.vid; st.v = V.get(st.vid);
    st.rig = truckRig(E, st.K, st.vid); st.rig.root.userData.st = st; MODES[s.mode].build(M, s, st, E); st.built = true; E.stepChanged(M);
    return true;
  },
  tick(M, s, st, E, dt) {
    if (!haul.setup(M, s, st, E)) return null;
    const V = E.api('vehicles'), v = V.getInto ? V.getInto(st.vid, st.v) : (st.v = V.get(st.vid)); if (!v) return { fail: 'wrecked' };
    const p = E.pos(), H = MODES[s.mode];
    if (st.phase === 'go') {
      const n = D(p, YARD_C) < 45; if (n !== st.near) { st.near = n; E.stepChanged(M); }
      const foot = s.mode === 'heavy'; // מתחילים ברגל, ליד הרצועות
      if (foot ? p.mode === 'foot' && D(p, v) < 14 : p.vid === st.vid) { st.t0 = M.t; quiet(() => E.api('ui').closeBrief()); H.start(M, s, st, E); }
      return null;
    }
    const left = s.time - (M.t - st.t0), r = H.tick(M, s, st, E, dt);
    if (st.gone) return null;
    prompt(st, E, r === 'done' ? null : H.hint(st, s, E));
    const o = r === 'done' ? '' : H.goal(st, s); if (o && o !== st.goalT) { st.goalT = o; M.dirty = true; }
    // רחוק מהחצר — היא יורדת מהזיכרון
    if (st.Y && !st.yardOff && s.mode !== 'dock' && D(p, YARD_C) > 260 && D(v, YARD_C) > 260) { st.yardOff = true; st.Y.dispose(); }
    if ((st.pt = (st.pt || 0) - dt) <= 0 && r !== 'done') { st.pt = 0.2; panel({ title: TITLE[s.mode], time: mmss(left), ...H.panel(st, s), note: st.err ? `טעויות: <b>${st.err}</b> · קנס ₪${st.err * s.cfg.error}` : '' }); }
    if (r === 'done') {
      const dmg = clamp(Math.round(st.dmg + st.err * 12 + (st.slip || 0) * 40), 0, 100), EC = E.api('economy'); st.result = { timeLeft: Math.max(0, left), time: s.time, dmg };
      if (st.err) EC.spend(s.cfg.error * st.err, 'job:logistics:errors'); else if (!st.hits) { EC.add(s.cfg.clean, 'job:logistics:clean'); E.notify(`הובלה נקייה · ‎+₪${s.cfg.clean}`, { kind: 'ok' }); }
      return 'done';
    }
    if (r && r.fail) return r;
    if (left <= 0 && st.phase !== 'drop' && st.phase !== 'move') return { fail: 'time' };
    return null;
  },
  event(M, s, st, E, type, e) { // מכה למשאית: המטען נפגע, ומטען כבד זז
    if (type !== 'vehicle:collision' || !st.built || st.t0 == null || !e || e.vid !== st.vid) return;
    const sp = Number.isFinite(e.impulse) ? e.impulse : 3; if (sp < 1.6 || M.t - (st.lastHit || -9) < 1.5) return;
    st.lastHit = M.t; st.hits++; st.dmg += Math.min(25, sp * 3); if (s.mode === 'heavy' && st.off) { st.off.x += (st.hits % 2 ? 1 : -1) * Math.min(0.16, sp * 0.02); st.tight = Math.max(0, st.tight - 0.15); }
    if (s.mode === 'dock' && st.phase === 'park') mistake(M, st, E, s, 'מכה חזקה — לאט יותר'); else E.notify('מכה! המטען נפגע', { kind: 'warn', now: true });
  },
  wantsInteract: (M, s, st) => st.t0 != null,
  interact(M, s, st, E) { return st.t0 != null && !st.work ? MODES[s.mode].press(M, s, st, E) : false; },
  target(M, s, st) {
    if (st.phase === 'go' || !st.built) return st.near && st.v ? { x: st.v.x, z: st.v.z, radius: 4, label: 'המשאית' } : { x: GATE.x, z: GATE.z, radius: 12, label: 'חצר המחסן' };
    return MODES[s.mode].target(st, s);
  },
  objective(M, s, st, E) {
    if (st.phase === 'go' || !st.built) return !st.near ? 'סע לחצר המחסן ליד הנמל — הכניסה בין שני המחסנים' : s.mode === 'heavy' ? (E.pos().mode === 'foot' ? 'גש אל המשאית עם המטען הכבד' : 'חנה, צא מהרכב (E) וגש אל המשאית') : E.pos().mode === 'foot' ? 'עלה על המשאית (E)' : 'חנה, צא מהרכב (E) ועלה על המשאית';
    return MODES[s.mode].goal(st, s);
  },
  timeLeft: (M, s, st) => (st.t0 != null ? Math.max(0, s.time - (M.t - st.t0)) : null),
  exit(M, s, st, E) {
    if (st.gone) return;
    st.gone = true; panel(null); st.pk = 'x'; prompt(st, E, null);
    if (st.work) quiet(() => E.api('player').setControlEnabled(true));
    if (st.hold && st.hold.m || st.work) pose(E, null);
    for (const o of st.points) { if (o.P) o.P.dispose(); o.g.userData.dispose(); }
    if (st.rig) st.rig.dispose();
    // המשאית שייכת למחסן: יורדים ממנה, והיא נלקחת
    if (st.vid) quiet(() => { const P = E.api('player'); if (P.vehicle() === st.vid) P.exit(true); E.api('vehicles').despawn(st.vid); delete M.vehicles[ROLE]; });
    if (st.Y) st.Y.dispose(); for (const g of st.own) g.dispose(); if (st.K) st.K.dispose();
  },
  debug: (st) => ({ phase: st.phase, mode: st.mode, err: st.err, i: st.i }),
};
void LEN;

export default {
  also: [{ x: 1036, z: 2477, r: 10, name: 'חניון המשאיות', sub: 'להתחיל משמרת הובלה' }], // shared/depots.js
  id: 'logistics', name: 'לוגיסטיקה', after: 'm09', lic: 'LIC-03', giver: 'yaakov', data: 'jobs/logistics.json',
  depot: { x: 1174, z: 2485.5, r: 9, name: 'לוגיסטיקה', sub: 'להתחיל הובלה' },
  desc: 'הובלות גדולות: סבב אספקה לחנויות, מטען כבד עם רצועות ורוורס מדויק לרציף', icon: 'truck', color: '#2d72b8',
  roles: { [ROLE]: { types: ['tow'], name: 'המשאית', color: 0xf1f1ee } },
  quote: [{ distance: 0, timeLimit: 300 }, { distance: 3000, timeLimit: 480 }],
  variants: VARIANTS, makeJob, handlers: { lg_haul: haul },
};

// חוות טורבו — האתר (מכונה 88, סוכן ג'): המבנים, החצר, הגדרות, השלטים, הפרות והמטע. בלי הגידולים, אדמת החלקות והטרקטור.
// createSite(ctx) → { build(sync), frame(dt, cam), ready, group, statics, doors, setDoor, setApples, setOwned, trees, info, dispose }
// הפריסה — shared/farm.js. הבנייה בחתיכות (מחולל, עד BUILD_MS לפריים). הכול בקואורדינטות עולם, בחומרים של העיר — בלי תוכניות שיידר חדשות.
// הרשתות: רחוק (עד 900 מ'): קירות, קרקע, שלטים+עלים, זכוכית, רוטור. קרוב (עד 220 מ' מהגבול): פרטים, תפוחים, פרות, עובדים, דלתות. הפנים — עד 110 מ' מהחצר.
import * as THREE from 'three';
import { BOUNDS, FARM as F, YARD, farmL, farmW } from '../../shared/farm.js';
import { PADS } from '../../shared/pads.js';
import { makeMaterials, K } from '../city/materials.js';
import { SignBoard } from '../city/signs.js';
import { loadFiles } from '../city/brands.js';
import { Crew } from '../city/growth/crew.js';
import { Geo, createKit, signKit, toWorld } from './site_kit.js';
import * as art from './site_art.js';
import { BARN, barnLeaf, buildBarn } from './site_barn.js';
import { buildPack, buildShop, buildVillage } from './site_shop.js';
import { buildGreenhouses } from './site_green.js';
import { buildFences, buildGate, buildGround, buildYard, rotorGeo, rotorTail } from './site_yard.js';
import { buildCows, buildOrchard, cardGeometry, orchardTrees } from './site_life.js';

const BUILD_MS = 4, FAR = 900, NEAR = 220, INNER = 110;
let MATS = null, GLASS = null;
// אותו חומר בדיוק כמו הזכוכית של המוסך (growth/world3d.js) — אותה תוכנית שיידר
export const glassMat = () => GLASS || (GLASS = Object.assign(new THREE.MeshStandardMaterial({ color: 0xd6eef2, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false }), { name: 'farm-glass' }));

export function createSite(ctx) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const H = (x, z) => { const W = A('world'), v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
  const group = new THREE.Group(); group.name = 'farm-site'; group.visible = false;
  const statics = [], pads = [], far = [], near = [], inner = [], info = { ms: 0, stepMs: 0, steps: 0 };
  const doors = { barn: 1 }, st = { apples: false, picked: new Set(), owned: false };
  let job = null, ready = false, dead = false, board = null, apples = null, cows = null, leaf = null, rotor = null, crew = null, own = null, t = 0;
  // הנתונים שמגיעים לבד: הלוגו והמחירים. השלטים שתלויים בהם מצוירים שוב כשהם מגיעים (בבנייה בחתיכות — מחכים להם קודם)
  let crops = null, loaded = false; const redo = [];
  const load = Promise.all([loadFiles(['city_2.js']).catch(() => {}), Promise.resolve(ctx.data && ctx.data.json ? ctx.data.json('farm/farm.json') : null).then((d) => { crops = d && d.crops; }).catch(() => {})]).then(() => { loaded = true; if (ready && !dead) for (const i of redo) board.redraw(i); });

  function mesh(geo, mat, name, list, cast, recv = true) {
    const m = new THREE.Mesh(geo, mat); m.name = 'farm-' + name; m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tcShadowSet = true; if (!cast) m.userData.shadow = false;
    group.add(m); list.push(m); return m;
  }
  function* steps() {
    if (!MATS) MATS = makeMaterials();
    const k = createKit(H), cards = [[], [], []]; board = new SignBoard();
    const S = signKit(board); S.art = art; k.g = k.walls; yield;
    buildGround(k); yield;
    buildBarn(k, S); yield;
    const sh = buildShop(k, S, { crops: () => crops }); own = sh.own; yield;
    const pk = buildPack(k, S); yield;
    const vl = buildVillage(k, S); yield;
    buildGreenhouses(k); yield;
    buildGate(k, S); buildFences(k); yield;
    buildYard(k, S, cards, H); yield;
    const orch = buildOrchard(k, cards), rp = rotorTail(k); yield;
    // הכרטיסים של העלים — שלושה גוונים באותו אטלס
    cards.forEach((c, i) => { if (c.length) board.add(S.cell(256, 256, art.leaves(i, 5 + i), 256), cardGeometry(c), 0, 0, 0, 0, [0.03, 0.0]); }); yield;
    while (!loaded && !info.sync) yield 'wait';
    if (!loaded) redo.push(...S.live);
    const it = board.finishSteps('farm-signs', { cpu: true, maxH: 4096 }); let r = it.next(); while (!r.done) { yield; r = it.next(); }
    const sm = r.value; sm.userData.shadow = false; group.add(sm); far.push(sm); board.tex.anisotropy = 4; yield;
    for (const n of ['walls', 'ground', 'detail', 'inner']) {
      toWorld(k[n]); yield; const bs = k[n].buildSteps(); let q = bs.next(); while (!q.done) { yield; q = bs.next(); }
      info[n] = k[n].count / 3; mesh(q.value, n === 'ground' ? MATS.ground : MATS.facade, n, n === 'walls' || n === 'ground' ? far : n === 'detail' ? near : inner, n === 'walls'); k[n] = null; yield;
    }
    { const P = new Float32Array(k.glass.length * 18), N = new Float32Array(k.glass.length * 18); let o = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (const q of k.glass) { const W = q.map(([u, y, v]) => { const [x, z] = farmW(u, v); return [x, y, z]; }); a.fromArray(W[0]); b.fromArray(W[1]).sub(a); c.fromArray(W[2]).sub(a); b.cross(c).normalize(); for (const i of [0, 1, 2, 0, 2, 3]) { P.set(W[i], o); N[o] = b.x; N[o + 1] = b.y; N[o + 2] = b.z; o += 3; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); info.glass = P.length / 9; mesh(g, glassMat(), 'glass', far, false).renderOrder = 2; } yield;
    { const g = rotorGeo(), m = new THREE.Mesh(g.build(), MATS.facade), [x, z] = farmW(rp[0], rp[2]); m.name = 'farm-rotor'; m.position.set(x, rp[1], z); m.rotation.set(0, F.a, 0); m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; group.add(m); far.push(m); rotor = m; info.rotor = g.count / 3; }
    // הדלתות: רשת אחת, הקודקודים זזים לאורך החזית
    { const g = new Geo(1024), y0 = H(...farmW(BARN.U1, BARN.vc)); k.g = g; barnLeaf(k, y0, -1); const n0 = g.count; barnLeaf(k, y0, 1); toWorld(g); leaf = { p: g.p.slice(0, g.count * 3), n0, w: BARN.dw / 2 + 0.1 }; const m = mesh(g.build(), MATS.facade, 'doors', near, false); leaf.attr = m.geometry.attributes.position; m.frustumCulled = false; info.doors = g.count / 3; moveDoors(); } yield;
    { toWorld(orch.geo); const m = mesh(orch.geo.build(), MATS.facade, 'apples', near, false); apples = { m, p: m.geometry.attributes.position.array.slice(), stride: orch.stride, n: orch.geo.count }; info.apples = orch.geo.count / 3; } yield;
    { cows = buildCows(k, H); mesh(cows.geo, MATS.facade, 'cows', near, false); info.cows = cows.geo.attributes.position.count / 3; } yield;
    // האנשים: מוכר בחנות ובדוכן, שני אורזים, ופועל שהולך בחצר
    { const w = (u, v) => farmW(u, v), yaw = (a) => a - F.a; crew = new Crew((x, z) => H(x, z) + 0.05); const at = (q, o) => crew.add({ at: w(q[0], q[1]), yaw: yaw(q[2]), ...o });
      at(sh.seller, { role: 'stand', suit: '#f1ead8', vest: '#2f6b38', cap: '#e0c27a' }); at(vl.seller, { role: 'stand', suit: '#3f6f9a', vest: '#b5321f', cap: '#e0c27a', y: vl.y });
      at(pk.worker, { role: 'work', suit: '#3f6f9a', vest: '#f07a19', cap: '#f3efe4' }); at(pk.sorter, { role: 'work', suit: '#7a5a3a', vest: '#f0c419', cap: '#2f6b38' });
      crew.add({ path: [w(-6, 27), w(-6, 72), w(-8, 72), w(-8, 27)], suit: '#4a6f8f', cap: '#e0c27a' }); crew.add({ path: [w(-60, 91), w(40, 91), w(40, 88), w(-60, 88)], suit: '#8a4a2e', cap: '#e0c27a', speed: 1.05 });
      const m = crew.finish(MATS.facade); m.name = 'farm-crew'; m.matrixAutoUpdate = false; group.add(m); info.crew = m.geometry.attributes.position.count / 3;
      // מי שעומד בתוך מבנה — אור אפוי, כמו החדר
      const Q = m.geometry.attributes.aPar.array; for (const i of [0, 2, 3]) for (const [a, b] of crew.seg[i].parts) for (let j = a; j < b; j++) { Q[j * 4] = K.FINE; Q[j * 4 + 2] = 9; Q[j * 4 + 3] = 0.72; } }
    // גובה הנעליים: הרצפות והחצר מצוירות מעט מעל הקרקע
    const fr = { cx: F.x, cz: F.z, r: [F.ca, -F.sa], f: [F.sa, F.ca], p: farmW }; for (const [u0, v0, u1, v1, l] of [[BARN.U0, BARN.V0, BARN.U1, BARN.V1, 0.08], [15, 19.5, 29, 28.5, 0.08], [17, 51, 35, 65, 0.08], [YARD.u0 + 1, YARD.v0, YARD.u1 - 1, YARD.v1 - 1, 0.055]]) { const p = { fr, u0, v0, u1, v1, nu: Math.round((u1 - u0) / 4), nv: Math.round((v1 - v0) / 4), lift: l }; pads.push(p); PADS.add(p); }
    statics.push(...k.statics); api.trees = orchardTrees().map((q) => { const [x, z] = farmW(q.u, q.v); return { i: q.i, u: q.u, v: q.v, x, z }; });
    if (st.owned === false) toggleOwn(); applyApples();
  }
  // ---------- מצבים ----------
  function moveDoors() {
    if (!leaf) return; const a = Math.max(0, Math.min(1, doors.barn)) * leaf.w, P = leaf.attr.array, p = leaf.p, dx = F.sa * a, dz = F.ca * a;
    for (let i = 0; i < leaf.attr.count; i++) { const s = i < leaf.n0 ? -1 : 1; P[i * 3] = p[i * 3] + dx * s; P[i * 3 + 2] = p[i * 3 + 2] + dz * s; } leaf.attr.needsUpdate = true;
  }
  function applyApples() {
    if (!apples) return; apples.m.userData.off = !st.apples; if (!st.apples) apples.m.visible = false;
    const P = apples.m.geometry.attributes.position, s = apples.stride;
    for (let i = 0; i < s.length; i++) { const a = s[i] * 3, b = (i + 1 < s.length ? s[i + 1] : apples.n) * 3; if (st.picked.has(i)) for (let j = a; j < b; j++) P.array[j] = apples.p[a + (j % 3)]; else P.array.set(apples.p.subarray(a, b), a); } P.needsUpdate = true;
  }
  let ownP = null;
  function toggleOwn() {
    if (!own || !board || !board.mesh) return; const at = board.mesh.geometry.attributes.position, a = own.start * 3, b = a + own.count * 3; if (!ownP) ownP = at.array.slice(a, b);
    for (let i = a; i < b; i++) at.array[i] = st.owned ? ownP[i - a] : ownP[(i - a) % 3]; at.needsUpdate = true;
  }
  function advance(budget) {
    const t0 = performance.now();
    while (job) { const a = performance.now(), q = job.next(), d = performance.now() - a; info.ms += d; info.steps++; info.stepMs = Math.max(info.stepMs, d); if (q.done) { job = null; ready = api.ready = true; return; } if (q.value === 'wait' || performance.now() - t0 > budget) return; }
  }
  const cp = new THREE.Vector3(), show = (list, v) => { for (const m of list) { const w = v && !m.userData.off; if (m.visible !== w) m.visible = w; } };
  let vf = false, vn = null, vi = null;
  const api = {
    group, statics, doors, info, ready: false, trees: [],
    build(sync = false) { if (ready || dead) return; info.sync = sync; if (!job) job = steps(); if (sync) advance(Infinity); },
    frame(dt, cam) {
      if (job) advance(BUILD_MS); if (!ready) return; t += dt; if (!cam) return; cam.getWorldPosition(cp);
      const [u, v] = farmL(cp.x, cp.z), B = BOUNDS, Y = YARD, gap = (q) => Math.hypot(Math.max(q.u0 - u, 0, u - q.u1), Math.max(q.v0 - v, 0, v - q.v1)), d = gap(B), dy = gap(Y);
      const f = d < FAR + (vf ? 20 : 0), n = d < NEAR + (vn ? 12 : 0), i = dy < INNER + (vi ? 8 : 0);
      if (f !== vf) { vf = f; group.visible = f; } if (!f) return; if (n !== vn) { vn = n; show(near, n); } if (i !== vi) { vi = i; show(inner, i); }
      if (rotor) rotor.rotation.z = -t * 0.9 - Math.sin(t * 0.21) * 1.1;
      if (n) cows.frame(dt, Math.hypot(cows.center.x - cp.x, cows.center.z - cp.z)); if (crew) crew.frame(dt, n ? Math.max(0, d) : 999);
    },
    setDoor(id, a) { if (!(id in doors) || Math.abs(doors[id] - a) < 0.002) return; doors[id] = a; if (id === 'barn') moveDoors(); },
    setApples(ripe, picked) { st.apples = !!ripe; st.picked = new Set(picked || []); applyApples(); if (apples && vn) apples.m.visible = st.apples; },
    setOwned(b) { st.owned = !!b; if (ready) toggleOwn(); },
    dispose() { dead = true; job = null; for (const p of pads) PADS.delete(p); pads.length = 0; group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); if (board && board.mesh) { if (board.tex) board.tex.dispose(); board.mesh.material.dispose(); } if (group.parent) group.parent.remove(group); group.clear(); ready = api.ready = false; statics.length = 0; },
  };
  void load;
  return api;
}

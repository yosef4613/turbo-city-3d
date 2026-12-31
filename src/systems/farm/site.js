// חוות טורבו — האתר (מכונה 88, סוכן ג'): המבנים, החצר, הגדרות, השלטים, המכלאות והמטע. בלי הגידולים, אדמת החלקות והטרקטור.
// createSite(ctx) → { build(sync), frame(dt, cam), ready, group, statics, doors, setDoor, setApples, setOwned, trees, info, dispose }
// הפריסה — shared/farm.js. הבנייה בחתיכות (מחולל, עד BUILD_MS לפריים). הכול בקואורדינטות עולם, בחומרים של העיר — בלי תוכניות שיידר חדשות.
// הרשתות: רחוק (עד 900 מ'): קירות ודלתות, קרקע, שלטים+עלים, זכוכית, רוטור. קרוב (עד 220 מ' מהגבול): עובדים. החיות — herd.js.
// הפרטים, השערים והחציר של המכלאות (stock) והתפוחים (220 מ'), הפנים (עד 38 מ' מהמבנה) והחממות (60 מ') — באותה רשת ובאותה קריאת ציור של הקירות (segs).
// (3.3) בראש הרשת, לפני הקירות, מה שרואים רק מקרוב: תפוחים, הדברים הקטנים שבמכלאות והשערים. מהשער ומהחצר מתחילים לצייר אחריהם.
import * as THREE from 'three';
import { BOUNDS, BUILD, FARM as F, ORCHARD, PENS, YARD, farmL, farmW } from '../../shared/farm.js';
import { PADS } from '../../shared/pads.js';
import { addVolume, createVolume, removeVolume } from '../../shared/volumes.js';
import { makeMaterials, K, U } from '../city/materials.js';
import { SignBoard } from '../city/signs.js';
import { loadFiles } from '../city/brands.js';
import { Crew } from '../city/growth/crew.js';
import { Geo, NIGHT, createKit, signKit, toWorld } from './site_kit.js';
import * as art from './site_art.js';
import { BARN, barnLeaf, buildBarn } from './site_barn.js';
import { buildPack, buildShop, buildVillage } from './site_shop.js';
import { buildGreenhouses } from './site_green.js';
import { poolGeo, SHADE, tufts, buildFences, buildGate, buildGround, buildYard, rotorGeo, rotorTail } from './site_yard.js';
import { buildPenGround, buildPens, buildStock } from './site_pens.js';
import { buildOrchard, cardGeometry, orchardTrees } from './site_life.js';

const BUILD_MS = 4, FAR = 900, NEAR = 220, INNER = 38;
// טווחי הציור: [מלבן מקומי, מרחק המצלמה מהמלבן]. הפנים — לפי המרחק מהמבנה עצמו; רחוק יותר — לוח כהה מאחורי הפתחים (stops)
const box = (b, p = 0) => ({ u0: b.u - b.w / 2 - p, v0: b.v - b.d / 2 - p, u1: b.u + b.w / 2 + p, v1: b.v + b.d / 2 + p });
const PENBOX = { u0: PENS.cows.u0, v0: 149, u1: 58, v1: 205 };
const RANGE = { detail: [BOUNDS, NEAR], green: [{ ...box(BUILD.ghW), u1: BUILD.ghE.u + BUILD.ghE.w / 2 }, 60], apples: [ORCHARD, 100], small: [PENBOX, 90], stock: [PENBOX, 140], barn: [box(BUILD.barn), INNER], shop: [box(BUILD.shop), INNER], pack: [box(BUILD.pack), INNER] };
let MATS = null, GLASS = null;
// היריעה: חומר בסיסי שקוף — הזול ביותר, ובתוכנית שיידר שכבר קיימת במשחק. הצבע לפי השעה (frame), כי החומר לא מקבל אור
export const glassMat = () => GLASS || (GLASS = Object.assign(new THREE.MeshBasicMaterial({ color: 0xe2f0f2, transparent: true, opacity: 0.2, depthWrite: false }), { name: 'farm-glass' }));
const G_DAY = new THREE.Color(0xe2f0f2), G_NIGHT = new THREE.Color(0x1d2830);

let POOL = null;
export function poolMat() {
  if (POOL) return POOL;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, a] of [[0, 1], [0.25, 0.72], [0.55, 0.26], [0.8, 0.06], [1, 0]]) r.addColorStop(t, `rgb(${Math.round(255 * a)},${Math.round(196 * a)},${Math.round(118 * a)})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  POOL = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); POOL.name = 'farm-pools'; return POOL;
}

// כמה Geo → גאומטריה אחת, בחתיכות של ~1 מ"ש (הכול יחד: 31 מ"ש בצעד אחד, תוך כדי נסיעה אל החווה). אותם סוגי מאפיינים כמו Geo.build
function* join(list, n) {
  const P = new Float32Array(n * 3), N = new Int8Array(n * 3), F = new Float32Array(n * 2), Q = new Float32Array(n * 4), CH = 24576, box = new THREE.Box3(), v = new THREE.Vector3(); yield;
  let ok = true; for (const g of list) for (let i = 0; i < g.count * 3 && ok; i++) if (!(g.c[i] >= 0 && g.c[i] <= 1)) ok = false; yield; // צבע מעל 1 (מואר) — עשרוני, כמו ב-packColors
  const C = ok ? new Uint16Array(n * 3) : new Float32Array(n * 3); let o = 0; yield;
  for (const g of list) {
    const m = g.count, m3 = m * 3, b = o * 3; P.set(g.p.subarray(0, m3), b); F.set(g.f.subarray(0, m * 2), o * 2); Q.set(g.q.subarray(0, m * 4), o * 4); yield;
    for (let s = 0; s < m3; s += CH) { const e = Math.min(m3, s + CH), sn = g.n, sc = g.c;
      for (let i = s; i < e; i++) { const x = sn[i]; N[b + i] = Math.round((x > 1 ? 1 : x < -1 ? -1 : x) * 127); }
      if (ok) for (let i = s; i < e; i++) C[b + i] = Math.round(sc[i] * 65535); else C.set(sc.subarray(s, e), b + s);
      for (let i = s; i < e; i += 3) box.expandByPoint(v.set(g.p[i], g.p[i + 1], g.p[i + 2]));
      yield; }
    o += m;
  }
  const G = new THREE.BufferGeometry(); for (const [k, a, s, nm] of [['position', P, 3, false], ['normal', N, 3, true], ['color', C, 3, ok], ['aFac', F, 2, false], ['aPar', Q, 4, false]]) G.setAttribute(k, new THREE.BufferAttribute(a, s, nm));
  G.boundingBox = box; G.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); return G;
}
export function createSite(ctx) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const H = (x, z) => { const W = A('world'), v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
  const group = new THREE.Group(); group.name = 'farm-site'; group.visible = false;
  const statics = [], pads = [], lod = [], segs = [], info = { ms: 0, stepMs: 0, steps: 0 };
  const doors = { barn: 1 }, st = { apples: false, picked: new Set(), owned: false };
  let job = null, ready = false, dead = false, board = null, apples = null, stock = null, leaf = null, rotor = null, signs = null, walls = null, pools = null, crew = null, own = null, t = 0;
  // הנתונים שמגיעים לבד: הלוגו והמחירים. השלטים שתלויים בהם מצוירים שוב כשהם מגיעים (בבנייה בחתיכות — מחכים להם קודם)
  let crops = null, loaded = false; const redo = [];
  const load = Promise.all([loadFiles(['city_2.js']).then(() => art.loadLogo()).catch(() => {}), Promise.resolve(ctx.data && ctx.data.json ? ctx.data.json('farm/farm.json') : null).then((d) => { crops = d && d.crops; }).catch(() => {})]).then(() => { loaded = true; if (ready && !dead) for (const i of redo) board.redraw(i); });

  function mesh(geo, mat, name, cast, recv = true) {
    const m = new THREE.Mesh(geo, mat); m.name = 'farm-' + name; m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tcShadowSet = true; if (!cast) m.userData.shadow = false;
    group.add(m); if (RANGE[name]) { lod.push({ m, r: RANGE[name][0], d: RANGE[name][1], name }); m.visible = false; } return m;
  }
  const seg = (n) => segs.find((s) => s.name === n);
  function* steps() {
    if (!MATS) MATS = makeMaterials();
    const k = createKit(H), cards = [[], [], []]; board = new SignBoard();
    const S = signKit(board); S.art = art; k.g = k.walls; k.small = new Geo(16384); yield;
    yield* buildPenGround(k); yield* buildGround(k); yield;
    // הפנים — רשת לכל מבנה: מהחצר רואים לכל היותר שניים, והשאר לא נשלח לכרטיס
    const rooms = [], room = function* (id, it) { k.inner = new Geo(32768); const r = yield* it; rooms.push([id, k.inner]); return r; }, cnt = (n) => { info['n_' + n] = [k.walls.count / 3, k.detail.count / 3, k.ground.count / 3]; return n; };
    yield* room('barn', buildBarn(k, S)); yield cnt('barn');
    const sh = yield* room('shop', buildShop(k, S, { crops: () => crops })); own = sh.own; yield cnt('shop');
    const pk = yield* room('pack', buildPack(k, S)); yield cnt('pack');
    const vl = yield* buildVillage(k, S); yield;
    const d0 = k.detail; k.detail = new Geo(16384); yield* buildGreenhouses(k); const green = k.detail; k.detail = d0; yield cnt('green');
    yield* buildGate(k, S); yield* buildFences(k); yield cnt('fence');
    yield* buildYard(k, S, cards, H); yield cnt('yard'); yield* buildPens(k, S); yield cnt('pens');
    const orch = yield* buildOrchard(k, cards), rp = rotorTail(k), firstLeaf = board.items.length; yield cnt('orchard');
    // הכרטיסים של העלים — שלושה גוונים באותו אטלס
    board.add(S.cell(128, 128, art.grass, 128), cardGeometry(tufts(k, SHADE.map((q) => [q[0], q[1], 0.6]))), 0, 0, 0, 0, [0.03, 0]);
    for (const [i, c] of cards.entries()) { yield; const cell = S.cell(256, 256, art.leaves(i, 5 + i), 256); for (let j = 0; j < c.length; j += 220) { board.add(cell, cardGeometry(c.slice(j, j + 220)), 0, 0, 0, 0, [0.03, 0]); yield; } }
    while (!loaded && !info.sync) yield 'wait';
    if (!loaded) redo.push(...S.live);
    const it = board.finishSteps('farm-signs', { cpu: true, maxH: 4096 }); let r = it.next(); while (!r.done) { yield; r = it.next(); }
    const sm = r.value; sm.userData.shadow = false; signs = { m: sm, leaf: board.items[firstLeaf].start, n: sm.geometry.attributes.position.count }; sm.geometry.setDrawRange(0, signs.leaf); group.add(sm); board.tex.anisotropy = 4; yield;
    // לוחות כהים מאחורי הדלתות והחלונות של כל מבנה: מכווצים לנקודה כשהפנים שלו מצוירים
    const stops = {}; k.g = k.walls; for (const [id, b, h] of [['barn', BUILD.barn, 3.2], ['barn', { ...BUILD.barn, d: 6 }, 8.6], ['shop', BUILD.shop, 3.4], ['pack', BUILD.pack, 4.6]]) { const s0 = k.walls.count; const y = k.HL(b.u, b.v), q = box(b, -0.2), c = '#4a3a2a'; for (const [a, e, n] of [[[q.u0, q.v0], [q.u1, q.v0], [0, 0, -1]], [[q.u1, q.v0], [q.u1, q.v1], [1, 0, 0]], [[q.u1, q.v1], [q.u0, q.v1], [0, 0, 1]], [[q.u0, q.v1], [q.u0, q.v0], [-1, 0, 0]]]) k.face([[a[0], y - 0.4, a[1]], [e[0], y - 0.4, e[1]], [e[0], y + h, e[1]], [a[0], y + h, a[1]]], n, c, NIGHT(1.6)); stops[id] = [stops[id] ? stops[id][0] : s0, k.walls.count]; }
    // r8-fast: כל המבנים, הדלתות והפנים — רשת אחת וקריאת ציור אחת. הסדר מהרחוק לקרוב, וכל פריים מציירים את ההתחלה עד הקרוב ביותר שנראה (segs); בצל רק הקירות
    const y0 = H(...farmW(BARN.U1, BARN.vc)), lg = new Geo(1024); k.g = lg; barnLeaf(k, y0, -1); const n0 = lg.count; barnLeaf(k, y0, 1); info.doors = lg.count / 3; const live = buildStock(k); yield;
    const byId = Object.fromEntries(rooms), order = [['apples', orch.geo], ['small', k.small], ['stock', live.g], ['walls', k.walls], ['doors', lg], ['detail', k.detail], ['green', green], ['shop', byId.shop], ['barn', byId.barn], ['pack', byId.pack]];
    let sum = 0;
    for (const [n, geo] of order) { info[n] = geo.count / 3; toWorld(geo); yield; const start = sum; sum += geo.count; segs.push({ name: n, start, head: segs.length < 3, end: sum, r: RANGE[n] && RANGE[n][0], d: RANGE[n] ? RANGE[n][1] : 0, on: false, far: !RANGE[n], drawn: !RANGE[n] }); }
    for (const n of ['walls', 'ground']) {
      let g; if (n === 'walls') g = yield* join(order.map((q) => q[1]), sum); else { info[n] = k.ground.count / 3; toWorld(k.ground); yield; const bs = k.ground.buildSteps(); let q = bs.next(); while (!q.done) { yield; q = bs.next(); } g = q.value; }
      const m = mesh(g, n === 'ground' ? MATS.ground : MATS.facade, n, n === 'walls');
      if (n === 'walls') {
        const at = m.geometry.attributes.position, G = m.geometry; const W = seg('walls'); walls = { at, G, start: W.start, end: seg('doors').end, stops: {} }; G.setDrawRange(walls.start, walls.end - walls.start);
        for (const id in stops) { const [a, b] = stops[id]; walls.stops[id] = { a: (W.start + a) * 3, p: at.array.slice((W.start + a) * 3, (W.start + b) * 3) }; }
        m.onBeforeShadow = () => G.setDrawRange(W.start, W.end - W.start); m.onAfterShadow = () => G.setDrawRange(walls.start, walls.end - walls.start);
        const a = W.end; leaf = { attr: at, a: a * 3, n: lg.count, n0, w: BARN.dw / 2 + 0.1, p: at.array.slice(a * 3, (a + lg.count) * 3) }; moveDoors();
        live.attach(at, seg('stock').start); api.stock = stock = live;
        const b = seg('apples').start; apples = { at, a: b * 3, p: at.array.slice(b * 3, seg('apples').end * 3), stride: orch.stride, n: orch.geo.count };
      } yield;
    }
    { const P = new Float32Array(k.glass.length * 18), N = new Float32Array(k.glass.length * 18); let o = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (const q of k.glass) { const W = q.map(([u, y, v]) => { const [x, z] = farmW(u, v); return [x, y, z]; }); a.fromArray(W[0]); b.fromArray(W[1]).sub(a); c.fromArray(W[2]).sub(a); b.cross(c).normalize(); for (const i of [0, 1, 2, 0, 2, 3]) { P.set(W[i], o); N[o] = b.x; N[o + 1] = b.y; N[o + 2] = b.z; o += 3; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); info.glass = P.length / 9; mesh(g, glassMat(), 'glass', false).renderOrder = 2; } yield;
    { const g = rotorGeo(), m = new THREE.Mesh(g.build(), MATS.facade), [x, z] = farmW(rp[0], rp[2]); m.name = 'farm-rotor'; m.position.set(x, rp[1], z); m.rotation.set(0, F.a, 0); m.castShadow = false; m.receiveShadow = false; m.userData.shadow = false; m.userData.tcShadowSet = true; group.add(m); rotor = m; info.rotor = g.count / 3; }
    // אור הפנסים על הקרקע בלילה
    { const q = poolGeo(k), n = q.P.length / 3, p = new Float32Array(q.P), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const [x, z] = farmW(q.P[i * 3], q.P[i * 3 + 2]); p[i * 3] = x; p[i * 3 + 2] = z; } const nr = new Float32Array(n * 3); for (let i = 1; i < n * 3; i += 3) nr[i] = 1; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.T, 2)); info.pools = n / 3; pools = mesh(g, poolMat(), 'pools', false, false); pools.renderOrder = 1; pools.visible = false; } yield;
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
    statics.push(...k.statics);
    // הולך הרגל והמצלמה: vehicles.addStatic עוצר רק רכבים, ולכן אותם קירות נרשמים גם כ"נפח" (shared/volumes.js) — דקים, עם הפתחים; ועוד עליית הגג, המדרגות והתקרות
    { const v = createVolume('farm', { x: F.x, z: F.z, ax: F.ca, az: -F.sa }); for (const s of statics) { const P = s.pts.map((p) => farmL(p[0], p[1])), u0 = Math.min(P[0][0], P[1][0]), u1 = Math.max(P[0][0], P[1][0]), v0 = Math.min(P[0][1], P[2][1]), v1 = Math.max(P[0][1], P[2][1]), w = u1 - u0, d = v1 - v0, cam = s.h > 3 && !/tree|shade|water|post/.test(s.id);
      if (d < 0.6 && w > d) v.wall(u0, (v0 + v1) / 2, u1, (v0 + v1) / 2, s.base, s.h, d / 2, s.base, cam); else if (w < 0.6 && d >= w) v.wall((u0 + u1) / 2, v0, (u0 + u1) / 2, v1, s.base, s.h, w / 2, s.base, cam); else for (const [a, b, c, e] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) v.wall(a, b, c, e, s.base, s.h, 0.05, s.base, cam); }
      for (const [t, ...a] of k.walk) v[t](...a); addVolume(v); } yield; api.trees = orchardTrees().map((q) => { const [x, z] = farmW(q.u, q.v); return { i: q.i, u: q.u, v: q.v, x, z }; });
    if (st.owned === false) toggleOwn(); applyApples();
  }
  // ---------- מצבים ----------
  function moveDoors() {
    if (!leaf) return; const a = Math.max(0, Math.min(1, doors.barn)) * leaf.w, P = leaf.attr.array, p = leaf.p, dx = F.sa * a, dz = F.ca * a;
    const o = leaf.a; for (let i = 0; i < leaf.n; i++) { const s = i < leaf.n0 ? -1 : 1; P[o + i * 3] = p[i * 3] + dx * s; P[o + i * 3 + 2] = p[i * 3 + 2] + dz * s; } leaf.attr.addUpdateRange(o, leaf.n * 3); leaf.attr.needsUpdate = true;
  }
  function applyApples() {
    if (!apples) return; const P = apples.at, o = apples.a, s = apples.stride; // תפוח שנקטף (או שעוד לא הבשיל) — מכווץ לנקודה
    for (let i = 0; i < s.length; i++) { const a = s[i] * 3, b = (i + 1 < s.length ? s[i + 1] : apples.n) * 3; if (!st.apples || st.picked.has(i)) for (let j = a; j < b; j++) P.array[o + j] = apples.p[a + (j % 3)]; else P.array.set(apples.p.subarray(a, b), o + a); }
    P.addUpdateRange(o, apples.n * 3); P.needsUpdate = true;
  }
  let ownP = null;
  function toggleOwn() {
    if (!own || !board || !board.mesh) return; const at = board.mesh.geometry.attributes.position, a = own.start * 3, b = a + own.count * 3; if (!ownP) ownP = at.array.slice(a, b);
    for (let i = a; i < b; i++) at.array[i] = st.owned ? ownP[i - a] : ownP[(i - a) % 3]; at.needsUpdate = true;
  }
  function advance(budget) {
    const t0 = performance.now();
    while (job) { const a = performance.now(), q = job.next(), d = performance.now() - a; info.ms += d; if (d > 8) (info.slow || (info.slow = [])).push([info.steps, Math.round(d), q.value]); info.steps++; info.stepMs = Math.max(info.stepMs, d); if (q.done) { job = null; ready = api.ready = true; return; } if (q.value === 'wait' || performance.now() - t0 > budget) return; }
  }
  const cp = new THREE.Vector3();
  const gap = (q, u, v) => Math.hypot(Math.max(q.u0 - u, 0, u - q.u1), Math.max(q.v0 - v, 0, v - q.v1));
  let vf = false, near = false;
  function setStop(id, on) { const s = walls.stops[id], P = walls.at; for (let i = 0; i < s.p.length; i++) P.array[s.a + i] = on ? s.p[i] : s.p[i % 3]; P.addUpdateRange(s.a, s.p.length); P.needsUpdate = true; }
  const api = {
    group, statics, doors, info, ready: false, trees: [], stock: null,
    build(sync = false) { if (ready || dead) return; info.sync = sync; if (!job) job = steps(); if (sync) advance(Infinity); },
    frame(dt, cam) {
      if (job) advance(BUILD_MS); if (!ready) return; t += dt; if (!cam) return; cam.getWorldPosition(cp);
      const [u, v] = farmL(cp.x, cp.z), d = gap(BOUNDS, u, v), f = d < FAR + (vf ? 20 : 0);
      if (f !== vf) { vf = f; group.visible = f; } if (!f) return;
      for (const l of lod) { const on = gap(l.r, u, v) < l.d + (l.on ? l.d * 0.06 : 0); if (on !== l.on) { l.on = on; l.m.visible = on; } }
      let end = 0, start = -1; for (const s of segs) { if (!s.far) s.on = gap(s.r, u, v) < s.d + (s.on ? s.d * 0.06 : 0); if (s.head ? s.on : s.far) { if (start < 0) start = s.start; } if (!s.head && (s.far || s.on)) end = s.end; }
      if (end !== walls.end || start !== walls.start) { walls.end = end; walls.start = start; walls.G.setDrawRange(start, end - start); for (const s of segs) { const on = s.end <= end && s.start >= start; if (on !== s.drawn) { s.drawn = on; if (walls.stops[s.name]) setStop(s.name, !on); if (s.name === 'detail') { near = on; signs.m.geometry.setDrawRange(0, on ? signs.n : signs.leaf); } } } }
      const nt = U.uNight.value; GLASS.color.lerpColors(G_DAY, G_NIGHT, nt); { const on = nt > 0.02 && d < 260; if (pools.visible !== on) pools.visible = on; if (on) POOL.color.setScalar(0.34 * nt); }
      if (rotor) rotor.rotation.z = -t * 0.9 - Math.sin(t * 0.21) * 1.1;
      if (stock) stock.flush(); if (crew) crew.frame(dt, near ? d : 999, cp);
    },
    setDoor(id, a) { if (!(id in doors) || Math.abs(doors[id] - a) < 0.002) return; doors[id] = a; if (id === 'barn') moveDoors(); },
    setApples(ripe, picked) { st.apples = !!ripe; st.picked = new Set(picked || []); applyApples(); },
    setOwned(b) { st.owned = !!b; if (ready) toggleOwn(); },
    dispose() { dead = true; job = null; removeVolume('farm'); for (const p of pads) PADS.delete(p); pads.length = 0; group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); if (board && board.mesh) { if (board.tex) board.tex.dispose(); board.mesh.material.dispose(); } if (group.parent) group.parent.remove(group); group.clear(); ready = api.ready = false; statics.length = 0; },
  };
  void load;
  return api;
}

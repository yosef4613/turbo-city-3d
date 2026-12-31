// ספארי טורבו — האתר: נבנה כשמתקרבים (מחולל, בפרוסות קטנות — core/far_region.js), הרשתות, השערים הזזים, האנשים וההתנגשות.
// הכול בחומרים קיימים של העיר, של אטלס השלטים ושל אגמי הפארק — בלי תוכניות שיידר חדשות. קריאות ציור: קרקע, מבנים, פרטים, שלטים+עלים,
// מים, שערים, אנשים (רק ליד הכניסה), ופנים המרפאה (רק מ-34 מ').
import * as THREE from 'three';
import { BOOTH, BOUNDS, CLINIC, DECK, HOLE, KIOSK, LION_GATES, PARK, POOL, RENT, SAFARI, WATERS, YARD, safL, safW } from '../../shared/safari.js';
import { PADS } from '../../shared/pads.js';
import { addVolume, createVolume, removeVolume } from '../../shared/volumes.js';
import { makeMaterials, K } from '../city/materials.js';
import { SignBoard } from '../city/signs.js';
import { Crew } from '../city/growth/crew.js';
import { lakeMaterial } from '../city/parks/water.js';
import { Geo, createKit, signKit, toWorld } from '../farm/site_kit.js';
import { cardGeometry } from '../farm/site_life.js';
import * as art from './site_art.js';
import * as B from './site_build.js';
import { stepMark } from '../../core/far_region.js';

const FAR = 700, NEAR = 200, INNER = 34, LEAF_W = 8.7, ARM = 4.9;
export const FR = { id: 'safari', W: safW, a: 0, x: SAFARI.x, z: SAFARI.z, ca: 1, sa: 0 };
let MATS = null, WATER = null;
export const waterMat = () => { if (!WATER) { WATER = lakeMaterial(); } return WATER; };
const box = (b, p = 0) => ({ u0: b.u - b.w / 2 - p, v0: b.v - b.d / 2 - p, u1: b.u + b.w / 2 + p, v1: b.v + b.d / 2 + p });
const GB = { u0: -112, v0: 240, u1: -72, v1: 332 }; // שערי האריות
const RANGE = { inner: [box(CLINIC), INNER], gates: [GB, 62, { u0: -6, v0: 60, u1: 6, v1: 66 }], water: [null, 62, null, WATERS.map((P) => ({ u0: P.u - P.a, v0: P.v - P.b, u1: P.u + P.a, v1: P.v + P.b }))] };

export function createSite(ctx) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const H = (x, z) => { const W = A('world'), v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
  const group = new THREE.Group(); group.name = 'safari-site'; group.visible = false;
  const statics = [], pads = [], lod = [], info = { ms: 0, stepMs: 0, steps: 0 }, y = {};
  let ready = false, dead = false, board = null, crew = null, gates = null, signs = null, main = null, warm = 0;

  function mesh(geo, mat, name, cast, recv = true) {
    const m = new THREE.Mesh(geo, mat); m.name = 'safari-' + name; m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tcShadowSet = true; if (!cast) m.userData.shadow = false;
    group.add(m); if (RANGE[name]) { lod.push({ m, r: RANGE[name][0], d: RANGE[name][1], r2: RANGE[name][2], rs: RANGE[name][3] || null, name, on: false }); m.visible = false; } return m;
  }
  // הלוגו העשיר (quarry/brands/data/art_safari.js) מצויר ב-Worker; אם הגיע אחרי שהגיליון נבנה — מציירים שוב רק את התא שלו
  async function artLogo(S) {
    try {
      const [br, de] = await Promise.all([import('../city/brands.js'), import('../city/brands/decode.js')]); if (!(await br.loadArt('safari')) || dead) return;
      S.logoImg = await de.decode({ kind: 'tcb', part: br.artPart('safari'), w: 384, h: 256 }); const R = A('render'); if (!dead && signs && S.logo != null) board.redraw(S.logo, R && R.renderer ? R.renderer() : null);
    } catch { /* נשאר לוח העץ עם השם */ }
  }
  function* steps() {
    if (!MATS) MATS = makeMaterials();
    const k = createKit(H, FR), cards = [[], [], []]; board = new SignBoard(); const S = signKit(board, FR); S.art = art; k.g = k.walls; artLogo(S); yield;
    stepMark.at = 'Ground'; yield* B.buildGround(k); stepMark.at = 'Fences'; yield* B.buildFences(k); stepMark.at = 'Rocks'; yield* B.buildRocks(k); stepMark.at = 'Gate'; yield* B.buildGate(k, S); stepMark.at = 'Booth'; yield* B.buildBooth(k, S); stepMark.at = 'Yard'; yield* B.buildYard(k, S, cards); stepMark.at = 'Kiosk'; yield* B.buildKiosk(k, S);
    k.inner = new Geo(32768); stepMark.at = 'Clinic'; yield* B.buildClinic(k, S); stepMark.at = 'Deck'; yield* B.buildDeck(k, S); stepMark.at = 'Signs'; yield* B.buildSigns(k, S); stepMark.at = 'Trees'; yield* B.buildTrees(k, cards); stepMark.at = 'Scatter'; yield* B.buildScatter(k, cards); yield;
    stepMark.at = 'tufts';
    y.deck = B.deckY(k); y.pool = B.waterY(k, POOL); y.hole = B.waterY(k, HOLE);
    const T = yield* B.tufts(k); for (const [L, draw] of [[T.dry, art.dryGrass], [T.reed, art.reeds]]) { const cell = S.cell(160, 160, draw, 160); for (let j = 0; j < L.length; j += 220) { board.add(cell, cardGeometry(L.slice(j, j + 220), FR), 0, 0, 0, 0, [0.03, 0]); yield; } }
    for (const [i, c] of cards.entries()) { const cell = S.cell(256, 256, art.leaves(i, 5 + i), 256); for (let j = 0; j < c.length; j += 220) { board.add(cell, cardGeometry(c.slice(j, j + 220), FR), 0, 0, 0, 0, [0.03, 0]); yield; } }
    stepMark.at = 'signs';
    const it = board.finishSteps('safari-signs', { cpu: true, maxH: 4096 }); let r = it.next(), nc = 0; while (!r.done) { yield; stepMark.at = 'signs ' + ++nc; r = it.next(); }
    signs = r.value; signs.userData.shadow = false; group.add(signs); board.tex.anisotropy = 4; signs.material.roughness = 0.96; signs.material.metalness = 0; /* עץ, עלים ועשב — בלי ברק השמש */ info.signs = signs.geometry.attributes.position.count / 3; yield;
    stepMark.at = 'append';
    // המבנים והפרטים ברשת אחת: מרחוק — רק ההתחלה (המבנים), ובמפת הצל — תמיד רק המבנים
    const nW = k.walls.count; info.walls = nW / 3; info.detail = k.detail.count / 3; yield* k.walls.appendSteps(k.detail); k.detail = null; yield;
    for (const [n, g, m] of [['main', k.walls, MATS.facade], ['ground', k.ground, MATS.ground], ['inner', k.inner, MATS.facade]]) { stepMark.at = 'world ' + n; toWorld(g, FR); yield; stepMark.at = 'geo ' + n; const bs = g.buildSteps(); let q = bs.next(); while (!q.done) { yield; q = bs.next(); } if (n !== 'main') info[n] = g.count / 3; const M = mesh(q.value, m, n, n === 'main'); if (n === 'main') { main = { m: M, n: g.count, w: nW, near: true }; M.onBeforeShadow = () => M.geometry.setDrawRange(0, main.w); M.onAfterShadow = () => M.geometry.setDrawRange(0, main.near ? main.n : main.w); } yield; }
    stepMark.at = 'water'; { const q = B.poolGeo(k, safW), n = q.P.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(q.CO, 3)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(n * 4), 4, true)); g.computeBoundingSphere(); info.water = n / 3; mesh(g, waterMat(), 'water', false, false); } yield;
    stepMark.at = 'gates';
    gates = buildGates(k); yield;
    stepMark.at = 'crew';
    { crew = new Crew((x, z) => H(x, z) + 0.06); const at = (u, v, yaw, o) => crew.add({ at: safW(u, v), yaw, ...o }), kh = { suit: '#b59a62', vest: '#8a7a45', cap: '#5a4a2a' }; // מדי ספארי
      at(BOOTH.u - 0.2, BOOTH.v - 0.2, -Math.PI / 2, { role: 'stand', ...kh, y: k.HL(0, BOOTH.v) + 0.3 }); at(KIOSK.u - 0.4, KIOSK.v + 1.2, Math.PI, { role: 'stand', suit: '#f1ead8', vest: '#c8541e', cap: '#c8541e' });
      at(RENT.u + 2.9, RENT.v, -Math.PI / 2, { role: 'stand', ...kh }); at(CLINIC.bed[0] + 0.2, CLINIC.bed[1] - 1.1, Math.PI, { role: 'work', suit: '#f4f6f2', vest: '#f4f6f2', cap: '#4f9a86' }); at(DECK.pad.u0 + 2.2, 104.6, Math.PI * 0.75, { role: 'stand', ...kh, y: y.deck + 0.02 });
      crew.add({ path: [safW(40, 46), safW(72, 46), safW(72, 62), safW(40, 62)], suit: '#4a6f8f', cap: '#2f3f4f', speed: 1.0 }); crew.add({ path: [safW(14, 40), safW(28, 40), safW(28, 48), safW(14, 48)], suit: '#6b5a45', cap: '#1e1a16', speed: 0.9 });
      yield; const m = yield* crew.finishSteps(MATS.facade); m.name = 'safari-crew'; m.matrixAutoUpdate = false; group.add(m); info.crew = m.geometry.attributes.position.count / 3;
      const Q = m.geometry.attributes.aPar.array; for (const [a, b] of crew.seg[3].parts) for (let j = a; j < b; j++) { Q[j * 4] = K.FINE; Q[j * 4 + 2] = 9; Q[j * 4 + 3] = 0.72; } } yield; // הווטרינר — אור של פנים
    stepMark.at = 'pads';
    const fr = { cx: SAFARI.x, cz: SAFARI.z, r: [1, 0], f: [0, 1], p: safW }; for (const [u0, v0, u1, v1, l] of [[CLINIC.u - CLINIC.w / 2, CLINIC.v - CLINIC.d / 2, CLINIC.u + CLINIC.w / 2, CLINIC.v + CLINIC.d / 2, 0.08], [YARD.u0, YARD.v0, YARD.u1, YARD.v1, 0.058], [PARK.u0, PARK.v0, PARK.u1, PARK.v1, 0.052], [-7, 9, 7, 92, 0.062]]) { const p = { fr, u0, v0, u1, v1, nu: Math.round((u1 - u0) / 4), nv: Math.round((v1 - v0) / 4), lift: l }; pads.push(p); PADS.add(p); }
    // זיכרון: מה שכבר לא משתנה יוצא מהזיכרון של המשחק אחרי שעלה לכרטיס (render/keep.js), והמאגרים של הבנייה משתחררים
    { const R = A('render'); for (const m of group.children) if (/-(main|ground|inner|water|signs)$/.test(m.name)) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (R && R.keepGeometry) R.keepGeometry(m.geometry); } } board.items.length = 0; k.walls = k.ground = k.inner = k.g = null;
    statics.push(...k.statics);
    stepMark.at = 'volume';
    { const v = createVolume('safari', { x: SAFARI.x, z: SAFARI.z, ax: 1, az: 0 }); for (const s of statics) { if (s.line) { const [a, b, w] = s.line; v.wall(a[0], a[1], b[0], b[1], s.base, s.h, w, s.base, false); continue; } const P = s.pts.map((p) => safL(p[0], p[1])), u0 = Math.min(P[0][0], P[1][0]), u1 = Math.max(P[0][0], P[1][0]), v0 = Math.min(P[0][1], P[2][1]), v1 = Math.max(P[0][1], P[2][1]), w = u1 - u0, d = v1 - v0, cam = s.h > 2.6 && !/tree/.test(s.id);
      if (d < 0.6 && w > d) v.wall(u0, (v0 + v1) / 2, u1, (v0 + v1) / 2, s.base, s.h, d / 2, s.base, cam); else if (w < 0.6 && d >= w) v.wall((u0 + u1) / 2, v0, (u0 + u1) / 2, v1, s.base, s.h, w / 2, s.base, cam); else for (const [a, b, c, e] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) v.wall(a, b, c, e, s.base, s.h, 0.05, s.base, cam); }
      for (const [t, ...a] of k.walk) v[t](...a); addVolume(v); }
  }

  // ---------- שערים: שתי זרועות של הקופה וארבע כנפיים של אזור האריות, ברשת אחת ----------
  function buildGates(k) {
    const g = new Geo(4096), P = []; k.g = g; const add = (id, kind, u, v, yy, make, extra) => { const a = g.count; make(); P.push({ id, kind, a, b: g.count, x: safW(u, v)[0], z: safW(u, v)[1], y: yy, open: 0, to: 0, solid: null, ...extra }); };
    const by = Math.max(k.HL(0, BOOTH.v - 3), k.HL(0, BOOTH.v + 3)) + 1.0; for (const s of [-1, 1]) add(s < 0 ? 'ticket' : 'exit', 'arm', s * (BOOTH.w / 2 + 0.2), BOOTH.v + BOOTH.d / 2 + 0.7, by, () => B.barrierArm(k, ARM), { s });
    for (const G of LION_GATES) for (const i of [0, 1]) add(`lion-${G.id}-${i}`, 'leaf', G.u[i], G.v[i], k.HL(G.u[i], G.v[i]) + 0.05, () => B.lionLeaf(k, LEAF_W), {});
    const m = mesh(g.build(), MATS.facade, 'gates', false); info.gates = g.count / 3; const at = m.geometry.attributes.position, nr = m.geometry.attributes.normal, p0 = g.p.slice(0, g.count * 3), n0 = nr.array.slice();
    const pose = (q) => { const X = at.array, N = nr.array; for (let i = q.a * 3; i < q.b * 3; i += 3) { let x = p0[i], yy = p0[i + 1], z = p0[i + 2], nx = n0[i], ny = n0[i + 1]; if (q.kind === 'arm') { x *= q.s; nx *= q.s; const t = q.open * 1.45 * q.s, c = Math.cos(t), s = Math.sin(t); [x, yy] = [x * c - yy * s, x * s + yy * c]; [nx, ny] = [nx * c - ny * s, nx * s + ny * c]; } else z -= q.open * LEAF_W * 0.98; X[i] = q.x + x; X[i + 1] = q.y + yy; X[i + 2] = q.z + z; N[i] = nx; N[i + 1] = ny; } at.needsUpdate = true; nr.needsUpdate = true; };
    // הזרוע הימנית מתקבלת בהיפוך x — הופכים את סדר המשולשים שלה
    { const q = P.find((e) => e.s === -1); for (let i = q.a; i < q.b; i += 3) for (const L of [p0, n0]) for (let c = 0; c < 3; c++) { const t = L[(i + 1) * 3 + c]; L[(i + 1) * 3 + c] = L[(i + 2) * 3 + c]; L[(i + 2) * 3 + c] = t; } }
    for (const q of P) pose(q); m.geometry.computeBoundingSphere(); m.geometry.boundingSphere.radius += 9; return { P, pose };
  }
  const solidOf = (q) => { const V = A('vehicles'); if (!V || !V.solid) return null; const [w, d] = q.kind === 'arm' ? [ARM, 0.16] : [0.2, LEAF_W], x = q.kind === 'arm' ? q.x + (q.s * w) / 2 : q.x; return V.solid([[x - w / 2, q.z + d / 2], [x + w / 2, q.z + d / 2], [x + w / 2, q.z - d / 2], [x - w / 2, q.z - d / 2]], q.kind === 'arm' ? 0.3 : 3.8, 'safari:' + q.id, q.kind === 'arm' ? q.y - 0.3 : q.y - 0.4); };

  const release = () => { const R = A('render'); if (board) board.release(R && R.renderer ? R.renderer() : null); }; // הקנבס של השלטים כבר בכרטיס
  function warming() { if (warm === 3) { group.visible = true; group.traverse((o) => { if (o.isMesh) { o.userData.fc = o.frustumCulled; o.frustumCulled = false; o.userData.vis = o.visible; o.visible = true; } }); } else if (warm === 1) { group.traverse((o) => { if (o.isMesh) { o.frustumCulled = o.userData.fc; o.visible = o.userData.vis; } }); group.visible = false; vf = false; release(); } warm--; }
  const fru = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(), seen = (x, y, z, r, far) => { if (Math.hypot(x - cp.x, z - cp.z) > far) return false; ball.center.set(x, y, z); ball.radius = r; return fru.intersectsSphere(ball); };
  const cp = new THREE.Vector3(), gap = (q, u, v) => Math.hypot(Math.max(q.u0 - u, 0, u - q.u1), Math.max(q.v0 - v, 0, v - q.v1)); let vf = false;
  const api = {
    group, statics, info, y, ready: false, warmUp() { warm = 3; }, restoreSigns() { if (board && board.tex) board.restore(); },
    /** הבנייה, צעד אחרי צעד. show() — אחרי שהכול עלה לכרטיס (או warmUp במצב סינכרוני): מכאן מצוירים */
    build: steps, show() { ready = api.ready = !dead; }, release,
    frame(dt, cam) {
      if (!ready || !cam) return; cam.getWorldPosition(cp); const [u, v] = safL(cp.x, cp.z), d = gap(BOUNDS, u, v), f = d < FAR + (vf ? 20 : 0);
      if (warm > 0) { warming(); return; } // במסך הטעינה: הכול מצויר פעם אחת, כדי שהרשתות והאטלס יעלו לכרטיס עכשיו ולא בדרך אל הפארק
      if (f !== vf || group.visible !== f) { vf = f; group.visible = f; } if (!f) return;
      { const q = d < NEAR + (main.near ? 14 : 0); if (q !== main.near) { main.near = q; main.m.geometry.setDrawRange(0, q ? main.n : main.w); } }
      for (const l of lod) { const on = (l.rs ? l.rs.reduce((m, r) => Math.min(m, gap(r, u, v)), 1e9) : Math.min(gap(l.r, u, v), l.r2 ? gap(l.r2, u, v) : 1e9)) < l.d + (l.on ? l.d * 0.06 : 0); if (on !== l.on) { l.on = on; l.m.visible = on; } }
      // השערים והאנשים מצוירים רק כשאחד מהם באמת בתמונה (התחום של כל רשת גדול, וסינון רגיל לא היה מועיל)
      cam.updateMatrixWorld(); fru.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (crew) { const q = gap(YARD, u, v), on = q < 22 && crew.seg.some((s) => !s.at || seen(s.at[0], cp.y, s.at[1], 3.2, 44)); crew.frame(dt, on ? q : 999); if (crew.mesh.visible !== on) crew.mesh.visible = on; }
      if (gates) { const l = gates.lod || (gates.lod = lod.find((q) => q.name === 'gates')), on = l.on && gates.P.some((q) => seen(q.x, q.y + 1.5, q.z, 8, 78)); if (l.m.visible !== on) l.m.visible = on; }
      for (const q of gates.P) if (q.shown !== q.open) { q.shown = q.open; gates.pose(q); }
    },
    /** כמה רשתות נוספות מצוירות עכשיו (אנשים, שערים, מים, פנים) — לפי זה נקבע כמה מיני חיות מצוירים בפירוט מלא */
    extra() { let n = crew && crew.mesh.visible ? 1 : 0; for (const l of lod) if (l.m.visible) n++; return n; },
    // שער: open(id, true/false). ההתנגשות נפתחת כשהכנף כבר ברובה פתוחה, ונסגרת מיד
    gate(id) { return gates ? gates.P.find((q) => q.id === id) : null; },
    setGate(id, on) { const q = api.gate(id); if (!q) return; q.to = on ? 1 : 0; },
    stepGates(dt) { if (!gates) return; const V = A('vehicles'); for (const q of gates.P) { if (q.open !== q.to) { const s = dt / (q.kind === 'arm' ? 0.9 : 1.7); q.open = q.to > q.open ? Math.min(1, q.open + s) : Math.max(0, q.open - s); } if (!q.solid) { q.solid = solidOf(q); q.blocked = null; } const b = q.open < (q.kind === 'arm' ? 0.6 : 0.8) && !(q.to === 0 && q.hold); if (q.solid && q.blocked !== b) { q.blocked = b; V.solidOn(q.solid, b); } } },
    dispose() { dead = true; const V = A('vehicles'); if (gates && V && V.solidOn) for (const q of gates.P) if (q.solid) V.solidOn(q.solid, false); removeVolume('safari'); for (const p of pads) PADS.delete(p); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); if (board && board.mesh) { if (board.tex) board.tex.dispose(); board.mesh.material.dispose(); } if (group.parent) group.parent.remove(group); group.clear(); ready = api.ready = false; statics.length = 0; },
  };
  return api;
}

// בסיס הגבעה — האתר: נבנה כשמתקרבים (core/far_region.js), בחומרים הקיימים של העיר ושל אטלס השלטים. קריאות ציור: מבנים (+פרטים מקרוב),
// קרקע, שלטים, מחסום וצלחת המכ"ם, ופנים (רק ליד ההאנגרים וחדר האוכל).
import * as THREE from 'three';
import { BASE, GATE, HANGARS, HQ, MESS, RADAR } from '../../shared/airbase.js';
import { PADS } from '../../shared/pads.js';
import { addVolume, createVolume, removeVolume } from '../../shared/volumes.js';
import { makeMaterials } from '../city/materials.js';
import { SignBoard } from '../city/signs.js';
import { Geo, createKit, signKit } from '../farm/site_kit.js';
import { stepMark } from '../../core/far_region.js';
import * as B from './site_build.js';

const FAR = 1000, NEAR = 190, INNER = 70;
export const FR = { id: 'airbase', W: (u, v) => [u, v], a: 0, x: 0, z: 0, ca: 1, sa: 0 };
let MATS = null;
const gap = (q, x, z) => Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - z, 0, z - q[3]));
const FULL = [BASE.x0, BASE.z0, 2112, BASE.z1], CORE = [BASE.x0, BASE.z0, BASE.x1, BASE.z1], STRIP = [BASE.x1, BASE.z0, 2112, 4];
const INN = [[HANGARS[0].x - 14, 74, HANGARS[2].x + 14, 110], [MESS.x - 15, MESS.z - 9, MESS.x + 15, MESS.z + 9], [HQ.x - 15, HQ.z - 9, HQ.x + 15, HQ.z + 9]];

export function createSite(ctx) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const H = (x, z) => { const W = A('world'), v = W && W.heightAt ? W.heightAt(x, z) : 0; return Number.isFinite(v) ? v : 0; };
  const group = new THREE.Group(), statics = [], pads = [], info = {}, arms = []; group.name = 'airbase-site'; group.visible = false;
  let ready = false, dead = false, board = null, main = null, inner = null, dish = null, armM = null, warm = 0, vf = false, t = 0;
  const mesh = (geo, mat, name, cast, recv = true) => { const m = new THREE.Mesh(geo, mat); m.name = 'airbase-' + name; m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tcShadowSet = true; if (!cast) m.userData.shadow = false; group.add(m); return m; };
  function* steps() {
    if (!MATS) MATS = makeMaterials();
    const k = createKit(H, FR); board = new SignBoard(); const S = signKit(board, FR); k.g = k.walls; k.inner = new Geo(32768); yield;
    stepMark.at = 'build'; yield* B.buildAll(k, S, { arms });
    stepMark.at = 'signs'; const it = board.finishSteps('airbase-signs', { cpu: true, maxH: 4096 }); let r = it.next(); while (!r.done) { yield; r = it.next(); } const sg = r.value; sg.userData.shadow = false; group.add(sg); board.tex.anisotropy = 4; sg.material.roughness = 0.9; sg.material.metalness = 0; info.signs = sg.geometry.attributes.position.count / 3; yield;
    const nW = k.walls.count; info.walls = nW / 3; info.detail = k.detail.count / 3; yield* k.walls.appendSteps(k.detail); k.detail = null; yield;
    for (const [n, g, m] of [['main', k.walls, MATS.facade], ['ground', k.ground, MATS.ground], ['inner', k.inner, MATS.facade]]) { stepMark.at = 'geo ' + n; const bs = g.buildSteps(); let q = bs.next(); while (!q.done) { yield; q = bs.next(); } if (n !== 'main') info[n] = g.count / 3; const M = mesh(q.value, m, n, n === 'main'); if (n === 'main') { main = { m: M, n: M.geometry.attributes.position.count, w: nW, near: true }; M.onBeforeShadow = () => M.geometry.setDrawRange(0, main.w); M.onAfterShadow = () => M.geometry.setDrawRange(0, main.near ? main.n : main.w); } if (n === 'inner') { inner = M; M.visible = false; } yield; }
    { const g = new Geo(4096); k.g = g; B.radarDish(k); dish = mesh(g.build(), MATS.facade, 'dish', true); dish.matrixAutoUpdate = true; dish.position.set(RADAR.x, BASE.y + RADAR.h + 0.2, RADAR.z - 1); }
    { const g = new Geo(1024); k.g = g; B.arm(k, 4.9); const G0 = g.build(); armM = arms.map((a, i) => { const m = mesh(G0, MATS.facade, 'arm' + i, false); m.matrixAutoUpdate = true; m.position.set(a.x, a.y, a.z); m.rotation.set(0, a.s > 0 ? -Math.PI / 2 : Math.PI / 2, 0); return { m, a, open: 0, to: 0, solid: null, on: null }; }); } yield;
    { const fr = { cx: 0, cz: 0, r: [1, 0], f: [0, 1], p: (u, v) => [u, v] }; for (const [u0, v0, u1, v1, l] of [[1082, 12, 1414, 74, 0.055], [1056, 124, 1196, 220, 0.055], [1290, 138, 1366, 206, 0.055], [1050, 227, 1484, 237, 0.055], [MESS.x - 15, MESS.z - 9, MESS.x + 15, MESS.z + 9, 0.1], [HQ.x - 15, HQ.z - 9, HQ.x + 15, HQ.z + 9, 0.1], ...HANGARS.map((h) => [h.x - h.w / 2 + 0.6, 74, h.x + h.w / 2 - 0.6, 107, 0.075])]) { const p = { fr, u0, v0, u1, v1, nu: Math.round((u1 - u0) / 4), nv: Math.round((v1 - v0) / 4), lift: l }; PADS.add(p); pads.push(p); } }
    { const R = A('render'); for (const m of group.children) if (/-(main|ground|inner|signs)$/.test(m.name)) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (R && R.keepGeometry) R.keepGeometry(m.geometry); } } board.items.length = 0;
    statics.push(...k.statics); k.walls = k.ground = k.inner = k.g = null;
    stepMark.at = 'volume'; const v = createVolume('airbase', { x: 0, z: 0, ax: 1, az: 0 }); let n = 0;
    for (const s of statics) { if (s.line) { const [a, b, w] = s.line; v.wall(a[0], a[1], b[0], b[1], s.base, s.h, w, s.base, false); continue; } const P = s.pts, u0 = Math.min(P[0][0], P[1][0]), u1 = Math.max(P[0][0], P[1][0]), v0 = Math.min(P[0][1], P[2][1]), v1 = Math.max(P[0][1], P[2][1]), w = u1 - u0, d = v1 - v0, cam = s.h > 3; if (d < 0.6 && w > d) v.wall(u0, (v0 + v1) / 2, u1, (v0 + v1) / 2, s.base, s.h, d / 2, s.base, cam); else if (w < 0.6 && d >= w) v.wall((u0 + u1) / 2, v0, (u0 + u1) / 2, v1, s.base, s.h, w / 2, s.base, cam); else for (const [a, b, c, e] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) v.wall(a, b, c, e, s.base, s.h, 0.05, s.base, cam); if (++n % 40 === 0) yield; }
    for (const [q, ...a] of k.walk) v[q](...a); addVolume(v);
  }
  const release = () => { const R = A('render'); if (board) board.release(R && R.renderer ? R.renderer() : null); };
  function warming() { if (warm === 3) { group.visible = true; group.traverse((o) => { if (o.isMesh) { o.userData.fc = o.frustumCulled; o.frustumCulled = false; o.userData.vis = o.visible; o.visible = true; } }); } else if (warm === 1) { group.traverse((o) => { if (o.isMesh && o.userData.vis !== undefined) { o.frustumCulled = o.userData.fc; o.visible = o.userData.vis; } }); group.visible = false; vf = false; release(); } warm--; }
  const cp = new THREE.Vector3(), api = {
    group, statics, info, ready: false, build: steps, release, warmUp() { warm = 3; }, show() { ready = api.ready = !dead; },
    frame(dt, cam) {
      if (!ready || !cam) return; if (warm > 0) { warming(); return; } cam.getWorldPosition(cp); const d = gap(FULL, cp.x, cp.z), f = d < FAR + (vf ? 20 : 0); if (f !== vf || group.visible !== f) { vf = f; group.visible = f; } if (!f) return;
      const c = Math.min(gap(CORE, cp.x, cp.z), gap(STRIP, cp.x, cp.z)), q = c + Math.max(0, cp.y - 60) < NEAR + (main.near ? 14 : 0); if (q !== main.near) { main.near = q; main.m.geometry.setDrawRange(0, q ? main.n : main.w); }
      const i = cp.y < 60 && INN.some((r) => gap(r, cp.x, cp.z) < INNER + (inner.visible ? 4 : 0)); if (inner.visible !== i) inner.visible = i;
      t += dt; dish.rotation.y = -t * 0.9; for (const a of armM) if (a.shown !== a.open) { a.shown = a.open; a.m.rotation.set(0, a.a.s > 0 ? -Math.PI / 2 : Math.PI / 2, a.open * 1.38); }
    },
    openGate(on) { if (armM) for (const a of armM) a.to = on ? 1 : 0; },
    stepGate(dt) { if (!armM) return; const V = A('vehicles'); for (const a of armM) { if (a.open !== a.to) a.open = a.to > a.open ? Math.min(1, a.open + dt / 0.9) : Math.max(0, a.open - dt / 0.9); if (!a.solid && V && V.solid) { const z0 = a.a.s > 0 ? a.a.z : a.a.z - 4.9, z1 = z0 + 4.9; a.solid = V.solid([[a.a.x - 0.08, z1], [a.a.x + 0.08, z1], [a.a.x + 0.08, z0], [a.a.x - 0.08, z0]], 0.35, 'airbase:arm', a.a.y - 0.2); } const b = a.open < 0.6; if (a.solid && a.on !== b) { a.on = b; V.solidOn(a.solid, b); } } },
    dispose() { dead = true; const V = A('vehicles'); if (armM && V && V.solidOn) for (const a of armM) if (a.solid) V.solidOn(a.solid, false); removeVolume('airbase'); for (const p of pads) PADS.delete(p); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); if (board && board.tex) board.tex.dispose(); group.removeFromParent(); ready = api.ready = false; },
  };
  void GATE; return api;
}

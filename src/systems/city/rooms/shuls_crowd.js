// מי שנמצא בחוץ, ליד בתי הכנסת בשכונות ובחצר הישיבה (r8-shuls): נכנסים לפני התפילה, יוצאים אחריה, ובחורים שמדברים בחצר. גברים, בחורים וילדים בלבד.
// הדמויות של הולכי הרגל (אותה תוכנית שיידר). רשת אחת לכל ארבעת המקומות; מוצגת רק מ-90 מ' ומי שבתמונה, ולכן אין לה עלות בשאר העיר.
import * as THREE from 'three';
import { makePedMeshes, putPed, PED_ATTRS as ATTR } from '../../peds/mesh.js';
import { makeLook } from '../synagogue/crowd.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';
import { SHULS, toWorld, toLocal, headingOf, floorY, phase } from '../../../shared/shuls.js';

const MAX = 14, TAU = Math.PI * 2, PI = Math.PI;
// קבוצות שעומדות ומדברות: [x, d] — אמצע הקבוצה, וכמה
const SPOTS = { market: [[4.9, -1.45, 2]], old: [[-4.6, -4.4, 2], [4.2, -4.6, 3]], fresh: [[-6, -4.4, 3], [7, -4.6, 2]], yeshiva: [[-3.8, -8.2, 3], [3.6, -14.6, 3], [-8.6, -15.4, 2]] };
const FLOW = { quiet: 0, learn: 0, meal: 0, gather: 1, pray: 0 };
export function createShulCrowd(ctx, H) {
  const call = (id, f, ...a) => { try { const s = ctx.api(id); return s && s[f] ? s[f](...a) : undefined; } catch { return undefined; } };
  const M = makePedMeshes(MAX, MAX, 'shuls-out'); PED_CROWDS.add(M.near); PED_CROWDS.add(M.far);
  const group = new THREE.Group(); group.name = 'shuls-crowd'; group.add(M.near, M.far); M.near.visible = M.far.visible = false; call('render', 'add', group);
  const list = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), F = new THREE.Frustum(), FM = new THREE.Matrix4(), SP = new THREE.Sphere(new THREE.Vector3(), 1.2), pos = {};
  let site = null, Y = 0, acc = 9, was = '';
  const R = (a, b) => a + Math.random() * (b - a), low = () => call('render', 'quality') === 'low';
  const way = (s) => { const g = s.gate ? [[R(-1.2, 1.2), s.lot.d0 - 1.2], [R(-1.1, 1.1), s.gate.d + 1.4]] : [[R(-7, 7), s.lot.d0 - (s.key === 'market' ? 1.1 : 0.9)]], o = s.key === 'old' ? [[R(-1.4, 1.4), -6.2]] : []; return [...g, ...o, [R(-1.2, 1.2), Math.max(s.lot.d0, -3.4)], [R(-0.6, 0.6), -0.4]]; };
  const add = (st, o) => { const a = { st, look: makeLook(o && o.kind), x: 0, d: 0, y: 0, yaw: 0, ph: Math.random() * TAU, amp: 0, head: 0, t: 0, i: 1, path: null, ...o }; a.sp = Math.min(1.35, a.look.v); if (a.path) { [a.x, a.d] = a.path[0]; a.amp = 0.85; } list.push(a); return a; };
  function fill(s, first) {
    const c = ctx.clock, ph = phase(s.key, c.day, c.tod), w = call('render', 'weather'), wet = w === 'rain' || w === 'storm', cap = low() ? 9 : MAX; if (first) list.length = 0;
    if (was.startsWith('pray') && ph.id !== 'pray' && !first) for (let i = 0; i < 6 && list.length < cap; i++) add('out', { path: way(s).reverse(), wait: i * 1.6 }); was = ph.id;
    const walkers = list.filter((a) => a.path).length; if (FLOW[ph.id] && walkers < 4 && list.length < cap && (first || Math.random() < 0.6)) add('in', { path: way(s) });
    const day = c.tod > 7.5 && c.tod < 22 && ph.id !== 'pray' && !wet; const st = list.filter((a) => a.st === 'stand'); if (!day) { for (const a of st) if (Math.random() < 0.3) { a.st = 'in'; a.path = [[a.x, a.d], [R(-1, 1), -2.5], [0, -0.4]]; a.i = 1; a.amp = 0.85; } return; }
    if (!st.length && list.length < cap - 2) for (const [x, d, n] of SPOTS[s.key]) for (let i = 0, o = Math.random() * TAU; i < n && list.length < cap; i++) { const t = o + (i / n) * TAU, r = 0.42 + n * 0.11, a = add('stand', s.key === 'yeshiva' ? { kind: Math.random() < 0.8 ? 'bochur' : 'man' } : {}); a.x = x + Math.cos(t) * r; a.d = d + Math.sin(t) * r; a.yaw = a.y0 = Math.atan2(x - a.x, d - a.d); }
  }
  return {
    step(dt) {
      const P = ctx.api('player'), p = P && (P.positionInto ? P.positionInto(pos) || pos : P.position()); if (!p) return; let s = null, bd = 95; for (const q of SHULS) { const e = Math.hypot(q.O[0] - p.x, q.O[1] - p.z); if (e < bd) { bd = e; s = q; } }
      if (s !== site) { site = s; acc = 0; was = ''; if (s) { Y = floorY(s, H); fill(s, true); } else { list.length = 0; M.near.count = M.far.count = 0; M.near.visible = M.far.visible = false; } } if (!site) return;
      if ((acc += dt) > 1.1) { acc = 0; fill(site, false); } const [px, pd] = toLocal(site, p.x, p.z);
      for (let i = list.length - 1; i >= 0; i--) { const a = list[i]; a.t += dt; const ox = a.x - px, od = a.d - pd, e = Math.hypot(ox, od);
        if (a.path) { if (a.wait > 0) { a.wait -= dt; continue; } if (e < 0.9 && e > 0.01) { a.x += (ox / e) * dt; a.d += (od / e) * dt; } const n = a.path[a.i], x = n[0] - a.x, d = n[1] - a.d, l = Math.hypot(x, d), k = a.sp * dt; if (l < k + 0.12) { if (++a.i >= a.path.length) { list.splice(i, 1); continue; } } else { a.x += (x / l) * k; a.d += (d / l) * k; const w = Math.atan2(x, d); let q = (w - a.yaw) % TAU; if (q > PI) q -= TAU; if (q < -PI) q += TAU; a.yaw += q * Math.min(1, dt * 6); } a.ph += k * 4.6 / (a.look.h / 1.75); } else { a.amp = 0; a.head = Math.sin(a.t * 0.5 + a.ph) * 0.3; a.yaw = a.y0 + Math.sin(a.t * 0.23 + a.ph * 2) * 0.12; } }
    },
    frame() {
      if (!site) return; const C = call('render', 'camera'); if (!C) return; FM.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); F.setFromProjectionMatrix(FM, THREE.WebGLCoordinateSystem, !!(C.reversedDepth ?? C._reversedDepth)); let nn = 0, nf = 0;
      if (M.material && M.material.userData.glow) M.material.userData.glow.value = ctx.clock.tod < 6 || ctx.clock.tod > 18.8 ? 0.2 : 0;
      for (const a of list) { if (a.wait > 0) continue; const w = toWorld(site, a.x, a.d), stoop = a.d > -1.3 && Math.abs(a.x) < 2, y = stoop ? Y : H(w[0], w[1]) + 0.12; a.y = a.y && Math.abs(a.y - y) < 0.6 ? a.y + (y - a.y) * 0.3 : y; SP.center.set(w[0], a.y + 0.9, w[1]); if (!F.intersectsSphere(SP)) continue; const cp = C.position, near = Math.hypot(w[0] - cp.x, w[1] - cp.z) < (low() ? 24 : 34), G = near ? M.near : M.far, i = near ? nn++ : nf++, sc = a.look.h / 1.75; _e.set(0, PI - headingOf(site, a.yaw), 0); _q.setFromEuler(_e); _p.set(w[0], a.y, w[1]); _s.set(sc, sc, sc); _m.compose(_p, _q, _s).toArray(G.instanceMatrix.array, i * 16); putPed(G.geometry.attributes, i, a.look, a.ph % (TAU * 64), a.path ? a.amp : 0, 0, a.head); }
      for (const [G, n] of [[M.near, nn], [M.far, nf]]) { G.count = n; G.visible = n > 0; if (!n) continue; G.instanceMatrix.needsUpdate = true; for (const x of ATTR) G.geometry.attributes[x].needsUpdate = true; }
    },
    stats: () => ({ site: site && site.id, people: list.length, walking: list.filter((a) => a.path).length, shown: M.near.count + M.far.count }),
  };
}

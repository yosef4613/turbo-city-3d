// (r9-depots) השטיפה שעובדת: עוצרים בתוך המנהרה (משאיות / אוטובוסים, וגם רכב פרטי), F — המברשות עוברות לאורך הרכב הלוך ושוב, מים וקצף,
// ובסוף הרכב נקי (vehicles.wash: הלכלוך של הדרך יורד מהצבע וחוזר לאט בנסיעה). כמו התדלוק (economy/fuel.js): משלמים בסוף, ומי שזז באמצע לא משלם.
// הציור — שלושה InstancedMesh עם החומר של המחסום, רק בזמן שטיפה. בלי אורות ובלי תוכניות חדשות.
import * as THREE from 'three';
import { builder } from '../city/airport/landside/cars.js';
import { BUSES, TRUCKS } from '../../shared/depots.js';

export const WASH_T = 9;
const NOT = new Set(['boat', 'air', 'bike', 'train']), N = 110;
const price = (s) => (s.kind === 'truck' || s.kind === 'bus' ? 90 : 40);

export function createWash(ctx, mat) {
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const spots = [{ id: 'wash_trucks', name: TRUCKS.name, w: TRUCKS.wash }, { id: 'wash_buses', name: BUSES.name, w: BUSES.wash }];
  let run = null, view = null;
  const mine = () => { const id = call('player', 'vehicle'), v = id ? call('vehicles', 'get', id) : null, s = v && call('vehicles', 'spec', v.type); return s && !NOT.has(s.kind) && v.type !== 'bicycle' && v.type !== 'horse' ? { id, v, s } : null; };
  const within = (w, v) => v.x > w.x0 - 1.5 && v.x < w.x1 + 1.5 && Math.abs(v.z - w.z) < w.half;
  for (const q of spots) call('ui', 'addPlace', { id: q.id, name: 'שטיפה', sub: 'שטיפת הרכב · ₪40, משאית או אוטובוס ₪90', x: (q.w.x0 + q.w.x1) / 2, z: q.w.z, r: (q.w.x1 - q.w.x0) / 2 + 2,
    when: () => { if (run) return false; const m = mine(); return !!(m && within(q.w, m.v) && Math.abs(m.v.speed) < 3); }, open: () => { start(q); return false; } });

  function build() {
    const mk = (n, fn) => { const b = builder(); fn(b); const m = new THREE.InstancedMesh(b.build(), mat, n); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.userData.tcShadowSet = true; group.add(m); return m; }, group = new THREE.Group(); group.name = 'depot-wash';
    // מברשת: ציר ו-12 כנפיים בשני צבעים, לאורך y באורך 1
    const brush = mk(3, (b) => { b.box(-0.07, 0, -0.07, 0.07, 1, 0.07, [0.6, 0.63, 0.66]); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = i % 2 ? [0.16, 0.45, 0.8] : [0.86, 0.9, 0.93], x = Math.cos(a), z = Math.sin(a), p = [-z * 0.07, x * 0.07], q = (y0, y1) => { const P = (r, y, e) => [x * r + p[0] * e, y, z * r + p[1] * e]; b.quad(P(0.06, y0, 1), P(0.46, y0, 1), P(0.46, y1, 1), P(0.06, y1, 1), c); b.quad(P(0.46, y0, -1), P(0.06, y0, -1), P(0.06, y1, -1), P(0.46, y1, -1), c); b.quad(P(0.46, y0, 1), P(0.46, y0, -1), P(0.46, y1, -1), P(0.46, y1, 1), c); }; q(0, 0.32); q(0.34, 0.66); q(0.68, 1); } });
    const drops = mk(N, (b) => b.box(-0.012, -0.13, -0.012, 0.012, 0.13, 0.012, [0.78, 0.9, 0.97])), foam = mk(N, (b) => b.box(-0.05, -0.04, -0.05, 0.05, 0.04, 0.05, [0.95, 0.97, 0.98]));
    call('render', 'add', group); return { group, brush, drops, foam };
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const set = (m, i, x, y, z, rx, ry, rz, sx, sy, sz) => { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz)); m.setMatrixAt(i, M); };
  const h01 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  function start(q) {
    const m = mine(), say = (t, k) => call('ui', 'toast', t, { kind: k || 'info', icon: 'car', ms: 3500 }); if (!m || !within(q.w, m.v)) return false;
    if (Math.abs(m.v.speed) > 0.8) { say('עצור בתוך המנהרה', 'warn'); return false; }
    const cost = price(m.s); if ((call('economy', 'money') ?? 1e9) < cost) { say('אין מספיק כסף לשטיפה', 'warn'); return false; }
    const L = m.s.len || 4.6, W = m.s.w || 1.9, H = m.s.h || 1.6;
    run = { q, vid: m.id, x: m.v.x, z: m.v.z, y: call('world', 'raycastGround', m.v.x, m.v.z) ?? call('world', 'heightAt', m.v.x, m.v.z), h: m.v.heading, L, W, H, cost, t: 0, snd: 0 };
    if (!view) view = build(); view.group.visible = true; ctx.emit('depots:wash', { vid: m.id, on: true }); return true;
  }
  function stop(done) {
    const r = run; run = null; if (view) view.group.visible = false; call('ui', 'prompt', null); if (!r) return;
    if (done && call('economy', 'spend', r.cost, 'depots:wash') !== false) { call('vehicles', 'wash', r.vid); call('ui', 'toast', `הרכב נקי ומבריק · ₪${r.cost}`, { kind: 'ok', icon: 'car', ms: 3500 }); } else call('ui', 'toast', 'השטיפה הופסקה — בלי תשלום', { kind: 'info', icon: 'car', ms: 3000 });
    ctx.emit('depots:wash', { vid: r.vid, on: false, done: !!done });
  }
  return {
    state: () => (run ? { t: run.t, vid: run.vid } : null), stop: () => run && stop(false),
    update(dt) {
      if (!run) return; const r = run, v = call('vehicles', 'get', r.vid); if (!v || call('player', 'vehicle') !== r.vid || Math.hypot(v.x - r.x, v.z - r.z) > 1.2) return stop(false);
      r.t += dt; if ((r.snd -= dt) <= 0) { r.snd = 0.55; call('audio', 'play', 'splashSmall', { volume: 0.35 }); }
      call('ui', 'prompt', { keys: ['F'], text: `שוטפים ${Math.min(100, Math.round((r.t / WASH_T) * 100))}%`, sub: 'F — לעצור' });
      if (r.t > 0.4 && ctx.input.pressed('action')) { ctx.input.consume('action'); return stop(false); } if (r.t >= WASH_T) stop(true);
    },
    frame() {
      if (!run || !view) return; const r = run, t = r.t, fx = Math.sin(r.h), fz = -Math.cos(r.h), rx = -fz, rz = fx, at = (u, s) => [r.x + fx * u + rx * s, r.z + fz * u + rz * s], u = Math.cos((t / WASH_T) * Math.PI * 4) * (r.L / 2 + 0.35), ry = -r.h, low = r.H < 2.2, hs = low ? r.H + 0.35 : Math.min(r.H + 0.3, r.q.w.h - 1.1);
      [1, -1].forEach((s, i) => { const p = at(u, s * (r.W / 2 + 0.36)); set(view.brush, i, p[0], r.y + 0.12, p[1], 0, s * t * 9, 0, 1, hs, 1); });
      { const w = r.W + 0.1, y = r.y + Math.min(r.H + 0.34, r.q.w.h - 0.65), p = at(u * 0.94, -w / 2), a = new THREE.Vector3(rx, 0, rz), qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a), sp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 9); M.compose(P.set(p[0], y, p[1]), qq.multiply(sp), S.set(0.85, w, 0.85)); view.brush.setMatrixAt(2, M); }
      for (let i = 0; i < N; i++) { // טיפות: מהקשת שליד המברשות אל הרכב והרצפה · קצף: על הדפנות והגג, מופיע מאחורי המברשת ונוזל
        const k = (t * (1.3 + h01(i)) + h01(i + 50)) % 1, s = i % 2 ? 1 : -1, top = i % 5 === 0, a = at(u + (h01(i + 9) - 0.5) * 1.8, top ? (h01(i + 3) - 0.5) * r.W : s * (r.W / 2 + 0.75 - k * 0.55)); set(view.drops, i, a[0], r.y + (hs + 0.5) * (1 - k * k), a[1], 0, ry, s * 0.3, 1, 1, 1);
        const c = (t * 0.45 + h01(i + 77)) % 1, f = at((h01(i + 21) - 0.5) * r.L * 0.96, top ? (h01(i + 3) - 0.5) * r.W * 0.7 : s * (r.W / 2 + 0.02)), z = t < WASH_T * 0.9 ? 0.5 + h01(i + 5) * 1.3 * (1 - c * 0.6) : Math.max(0.001, 1 - (t / WASH_T - 0.9) * 12); set(view.foam, i, f[0], r.y + (top ? (low ? r.H * 0.97 : r.H) : 0.35 + (Math.min(r.H, low ? 1.0 : 3) - 0.35) * (h01(i + 31) * 0.8 + 0.2) * (1 - c * 0.35)), f[1], 0, ry + i, 0, z, z, z);
      }
      for (const m of [view.brush, view.drops, view.foam]) m.instanceMatrix.needsUpdate = true;
    },
    dispose() { if (run) stop(false); for (const q of spots) call('ui', 'removePlace', q.id); if (view) { call('render', 'remove', view.group); for (const m of view.group.children) { m.geometry.dispose(); m.dispose(); } view = null; } },
  };
}

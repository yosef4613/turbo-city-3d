// בית הכנסת הגדול — המתפללים בחוץ: נכנסים לפני התפילה ויוצאים אחריה (לפי השעה), עומדים בקבוצות קטנות ברחבה, ויושבים על הספסלים.
// גברים, בחורים וילדים בלבד. אותה דמות של הולכי הרגל (peds/mesh.js — אותה תוכנית שיידר): שתי קריאות ציור לכל היותר.
import * as THREE from 'three';
import { makePedMeshes, pedBody, putPed, PED_ATTRS as ATTR, F as FL } from '../../peds/mesh.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';
import { SYN, F, G0, DOORS, toWorld, toLocal, isShabbat } from './layout.js';

const TAU = Math.PI * 2, { stairs, plaza } = SYN;
const Q = { low: { n: 42, near: 16, nd: 26 }, medium: { n: 54, near: 20, nd: 34 }, high: { n: 72, near: 30, nd: 44 } };
// לפי השעה: [עד שעה, נכנסים, יוצאים, עומדים] — חלק מהקהל המלא
const HOURS = [[5.5, 0, 0, 0], [6.3, 0.6, 0, 0.15], [7.6, 0.9, 0.25, 0.3], [9.5, 0.45, 0.7, 0.5], [12, 0.25, 0.25, 0.45], [15.5, 0.25, 0.2, 0.45], [17.8, 0.8, 0.15, 0.5],
  [18.9, 0.5, 0.3, 0.75], [20.2, 0.9, 0.2, 0.5], [21.6, 0.15, 0.85, 0.6], [23, 0.05, 0.3, 0.25], [24, 0, 0.08, 0]];
export function flow(day, tod) {
  const h = HOURS.find((r) => tod < r[0]) || HOURS[HOURS.length - 1], k = isShabbat(day, tod) ? 1.35 : 1;
  return { in: Math.min(1, h[1] * k), out: Math.min(1, h[2] * k), stand: Math.min(1, h[3] * k) };
}
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v * 0.9 + v * 0.1); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SKIN = ['#e6c0a0', '#e0b494', '#d8a988', '#cf9f80', '#c99673', '#b98462'].map(hex), COAT = ['#3a3e47', '#43464e', '#36415c', '#4d5058'].map(hex), GREY = ['#8f949c', '#6f7c94', '#a3927a'].map(hex);
const WHITE = hex('#f1f0eb'), PANT = ['#1b1d22', '#24272e', '#28324a'].map(hex), KIP = ['#101216', '#15171b', '#1f2a44'].map(hex), KIDS = ['#f1f0eb', '#a9c6e0', '#ffffff', '#cfe0f5'].map(hex);
export function makeLook(kind = null) {
  const u = Math.random(), k = kind || (u < 0.56 ? 'man' : u < 0.74 ? 'bochur' : u < 0.88 ? 'old' : 'kid');
  const L = { kind: k, flags: 0, skin: pick(SKIN), hair: Math.random() * 0.1, shirt: WHITE, pants: pick(PANT), acc: pick(COAT), h: 1.7 + Math.random() * 0.14, v: 1.25 + Math.random() * 0.25 };
  if (k === 'kid') { L.h = 1.12 + Math.random() * 0.28; L.shirt = pick(KIDS); L.acc = pick(KIP); L.flags = FL.KIPPAH | FL.TUCK | (Math.random() < 0.6 ? FL.PEOT : 0) | (Math.random() < 0.4 ? FL.TZITZIT : 0); return pedBody(L); }
  if (k === 'old') { L.h -= 0.05; L.v = 0.85 + Math.random() * 0.2; L.hair = 0.7 + Math.random() * 0.25; }
  if (Math.random() < 0.76) L.flags |= k !== 'bochur' && Math.random() < 0.4 ? FL.COAT : FL.JACKET; else { L.acc = pick(KIP); L.flags |= FL.TUCK; }
  if ((L.flags & (FL.JACKET | FL.COAT)) && Math.random() < 0.12) L.acc = pick(GREY);
  L.flags |= Math.random() < (k === 'bochur' ? 0.6 : 0.82) ? FL.HAT : FL.KIPPAH;
  if (k !== 'bochur' && Math.random() < 0.86) L.flags |= FL.BEARD;
  if ((L.flags & FL.BEARD) && Math.random() < 0.55) L.flags |= FL.LONG;
  if (Math.random() < 0.35) L.flags |= FL.PEOT;
  if (Math.random() < 0.35) L.flags |= FL.GLASSES;
  if (Math.random() < 0.14) L.flags |= FL.BAG;
  L.coat = L.acc; if (L.flags & FL.KIPPAH) L.acc = pick(KIP);
  return pedBody(L);
}
// גובה הרצפה (מקומי): רחבה, מדרגות, פודיום
function yAt(H, v, s) {
  const [l0, l1] = stairs.landing, ym = (F + G0) / 2;
  if (s >= stairs.s1) { const p = toWorld(v, s); return H(p[0], p[1]) + 0.13; }
  const lerp = (a, b, t) => a + (b - a) * t;
  if (Math.abs(v) <= stairs.v && s > stairs.s0) {
    // על המדרגה עצמה (לא על השיפוע) — כף הרגל על המדרך
    const st = (a, b, y0, y1) => { const t = (a - s) / (a - b), k = Math.ceil(t * 18 - 1e-6) / 18; return lerp(y0, y1, Math.min(1, Math.max(t, k - 0.02))); };
    if (s > l1) return st(stairs.s1, l1, G0, ym);
    if (s > l0) return ym;
    return st(l0, stairs.s0, ym, F);
  }
  return F;
}

export function createCrowd({ ctx, call, env }) {
  const M = makePedMeshes(Q.high.near, Q.high.n + 8, 'synagogue-out');
  PED_CROWDS.add(M.near); PED_CROWDS.add(M.far);
  const group = new THREE.Group(); group.name = 'synagogue-crowd'; group.add(M.near, M.far);
  call('render', 'add', group); // דרך render — אחרת החומר לא מקבל את האורות והצללים
  const list = [], H = env.H, stat = { in: 0, out: 0 };
  let acc = 0, first = true;
  const q = () => Q[call('render', 'quality')] || Q.low;
  const R = (a, b) => a + Math.random() * (b - a);
  const curbV = () => (Math.random() < 0.5 ? -1 : 1) * R(3, 34);

  function pathIn() {
    const d = pick(DOORS), v = curbV(), a = Math.max(-20, Math.min(20, v * 0.55 + R(-3, 3)));
    return [[v, plaza.s1 + 1.2], [v * 0.9, plaza.s1 - 4], [a, stairs.s1 + 1.5], [a * 0.8, stairs.s0 - 1.5], [d + R(-1.8, 1.8), 47.5], [d + R(-1.4, 1.4), 41], [d, 36.4]];
  }
  function add(kind, initial) {
    const a = { look: makeLook(), st: kind, v: 0, s: 0, y: 0, yaw: 0, ph: Math.random() * TAU, amp: 0, pose: 0, head: 0, t: R(0, 6), end: R(25, 70), path: null, i: 1, sp: 1 };
    a.sp = a.look.v;
    if (kind === 'in' || kind === 'out') {
      a.path = pathIn(); if (kind === 'out') a.path.reverse();
      // במילוי הראשון — מפוזרים לאורך הדרך
      if (initial) { a.i = 1 + Math.floor(Math.random() * (a.path.length - 1)); const p = a.path[a.i - 1], n = a.path[a.i], t = Math.random(); a.v = p[0] + (n[0] - p[0]) * t; a.s = p[1] + (n[1] - p[1]) * t; } else [a.v, a.s] = a.path[0];
      a.amp = 0.9;
    }
    list.push(a);
    return a;
  }
  // קבוצה עומדת: 2–4 אנשים במעגל, פונים זה אל זה (לפעמים אבא וילד)
  function addGroup() {
    for (let k = 0; k < 14; k++) {
      const up = Math.random() < 0.35, v = up ? R(-22, 22) : R(-30, 30), s = up ? R(49.5, 53.5) : R(73, 100);
      if (!up && Math.abs(Math.abs(v) - 14) < 2) continue;
      if (up && Math.abs(v) < 4) continue;
      if (list.some((a) => a.st === 'stand' && Math.hypot(a.v - v, a.s - s) < 5)) continue;
      const n = 2 + Math.floor(Math.random() * 2.4), r = 0.5 + n * 0.12, off = Math.random() * TAU;
      for (let i = 0; i < n; i++) { const a = add('stand'), t = off + (i / n) * TAU; a.v = v + Math.cos(t) * r; a.s = s + Math.sin(t) * r; a.yaw = Math.atan2(v - a.v, s - a.s); a.y0 = a.yaw; }
      return n;
    }
    return 0;
  }
  function addSitter() {
    const m = Math.random() < 0.5 ? -1 : 1, s = pick([79.7, 88.2]) + pick([-0.55, 0.55]);
    if (list.some((a) => a.st === 'sit' && Math.sign(a.v) === m && Math.abs(a.s - s) < 0.3)) return;
    const a = add('sit'); a.v = m * 32.2; a.s = s; a.yaw = -m * Math.PI / 2; a.pose = 1;
  }
  function balance(initial) {
    const c = ctx.clock, f = flow(c.day, c.tod), n = q().n, cnt = { in: 0, out: 0, stand: 0, sit: 0 };
    for (const a of list) cnt[a.st]++;
    const raining = (() => { const w = call('render', 'weather'); return w === 'rain' || w === 'storm'; })();
    const room = () => list.length < n;
    const wIn = Math.round(n * 0.55 * f.in), wOut = Math.round(n * 0.55 * f.out), wSt = raining ? 0 : Math.round(n * 0.42 * f.stand);
    if (initial) { while (cnt.in++ < wIn && room()) add('in', true); while (cnt.out++ < wOut && room()) add('out', true); }
    else { if (cnt.in < wIn && room() && Math.random() < 0.6) add('in'); if (cnt.out < wOut && room() && Math.random() < 0.6) add('out'); }
    let st = cnt.stand, guard = 0;
    while (st < wSt && list.length + 3 < n && guard++ < (initial ? 12 : 1)) st += addGroup();
    if (wSt && cnt.sit < 2 && room()) addSitter();
  }
  const turn = (cur, want, k) => { let d = (want - cur) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return cur + d * Math.min(1, k); };
  function stepOne(a, dt, pv, ps) {
    a.t += dt;
    if (a.path) {
      const n = a.path[a.i], dv = n[0] - a.v, ds = n[1] - a.s, d = Math.hypot(dv, ds), onSt = a.s < stairs.s1 && a.s > stairs.s0;
      const sp = a.sp * (onSt ? 0.62 : 1) * dt;
      // מפנים מקום לשחקן
      const px = a.v - pv, pz = a.s - ps, pd = Math.hypot(px, pz);
      if (pd < 1.1 && pd > 0.01) { a.v += (px / pd) * dt * 1.2; a.s += (pz / pd) * dt * 1.2; }
      if (d <= sp + 0.15) { a.i++; if (a.i >= a.path.length) return false; } else { a.v += (dv / d) * sp; a.s += (ds / d) * sp; a.yaw = turn(a.yaw, Math.atan2(dv, ds), dt * 6); }
      a.ph += sp * 4.6 / (a.look.h / 1.75);
    } else if (a.st === 'stand') {
      a.head = Math.sin(a.t * 0.5 + a.ph) * 0.35;
      a.yaw = a.y0 + Math.sin(a.t * 0.23 + a.ph * 2) * 0.12;
      if (a.t > a.end) { a.st = 'in'; if (flow(ctx.clock.day, ctx.clock.tod).in < 0.3) a.st = 'out'; const p = pathIn(); a.path = a.st === 'in' ? [[a.v, a.s], ...(a.s > stairs.s1 ? p.slice(2) : p.slice(4))] : [[a.v, a.s], ...(a.s > stairs.s1 ? [p[1], p[0]] : [p[3], p[2], p[1], p[0]])]; a.i = 1; a.amp = 0.9; a.head = 0; }
    } else if (a.t > a.end * 3) return false;
    return true;
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _f = new THREE.Frustum(), _fm = new THREE.Matrix4(), _sp = new THREE.Sphere(new THREE.Vector3(), 1.2);
  const pos = {};
  return {
    step(dt) {
      acc += dt;
      if (first) { first = false; balance(true); }
      if (acc > 0.8) { acc = 0; balance(false); }
      const P = ctx.api('player'), p = P && P.positionInto ? P.positionInto(pos) || pos : null;
      const L = p ? toLocal(p.x, p.z) : [1e6, 1e6];
      for (let i = list.length - 1; i >= 0; i--) if (!stepOne(list[i], dt, L[0], L[1])) { stat[list[i].st] = (stat[list[i].st] || 0) + 1; list[i] = list[list.length - 1]; list.pop(); }
    },
    frame(night, t, cam) {
      const k = q(), C = call('render', 'camera');
      M.material.userData.glow.value = night > 0.5 ? 0.2 : 0;
      if (C) { _fm.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); _f.setFromProjectionMatrix(_fm, THREE.WebGLCoordinateSystem, !!(C.reversedDepth ?? C._reversedDepth)); }
      let nn = 0, nf = 0;
      for (const a of list) {
        const w = toWorld(a.v, a.s), y = yAt(H, a.v, a.s);
        a.y = Math.abs(y - a.y) > 1.2 || !a.y ? y : a.y + (y - a.y) * 0.35;
        const d = Math.hypot(w[0] - cam.x, w[1] - cam.z);
        if (d > 210) continue;
        _sp.center.set(w[0], a.y + 0.9, w[1]);
        if (C && !_f.intersectsSphere(_sp)) continue;
        let G, i;
        if (d < k.nd && nn < k.near) { G = M.near; i = nn++; } else { G = M.far; i = nf++; }
        const sc = a.look.h / 1.75;
        _e.set(0, a.yaw + SYN.ang, 0); _q.setFromEuler(_e);
        _p.set(w[0], a.st === 'sit' ? a.y + 0.48 - a.look.hip * sc : a.y, w[1]); _s.set(sc, sc, sc);
        _m.compose(_p, _q, _s).toArray(G.instanceMatrix.array, i * 16);
        putPed(G.geometry.attributes, i, a.look, a.ph % (TAU * 64), a.path ? a.amp : 0, a.pose, a.head);
      }
      for (const [G, n] of [[M.near, nn], [M.far, nf]]) {
        G.count = n; G.visible = n > 0;
        if (!n) continue;
        G.instanceMatrix.needsUpdate = true;
        for (const x of ATTR) G.geometry.attributes[x].needsUpdate = true;
      }
    },
    nearDoor(i) { for (const a of list) if (a.path && Math.abs(a.v - DOORS[i]) < 2.4 && a.s < 40.6) return true; return false; },
    stats: () => ({ people: list.length, near: M.near.count, far: M.far.count, ...list.reduce((o, a) => { o[a.st] = (o[a.st] || 0) + 1; return o; }, {}), done: { ...stat } }),
    dispose() { PED_CROWDS.delete(M.near); PED_CROWDS.delete(M.far); call('render', 'remove', group); M.near.geometry.dispose(); M.far.geometry.dispose(); M.near.dispose(); M.far.dispose(); },
  };
}

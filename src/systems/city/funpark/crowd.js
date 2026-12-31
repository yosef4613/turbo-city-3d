// האנשים בפארק (r8-park): אבות עם ילדים שמסתובבים, עומדים בתור ליד המתקנים, ונוסעים בהם. גברים, בחורים וילדים בלבד — אותה דמות ואותה
// תוכנית שיידר של הולכי הרגל (peds/mesh.js). שתי קריאות ציור לכל היותר, ורק עד RANGE מ'. צל המגע — render/contact.js.
import * as THREE from 'three';
import { makePedMeshes, pedBody, putPed, PED_ATTRS, F as FL, STYLE } from '../../peds/mesh.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';
import { F, PARK } from './plan.js';

const RANGE = 120, RIDE = 100, NEAR = 24, MAXN = 40, MAXF = 190;
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const SKIN = ['#e6c0a0', '#e0b494', '#d8a988', '#cf9f80', '#c99673', '#b98462'].map(lin), PANT = ['#1b1d22', '#24272e', '#28324a', '#4a4336', '#3a4654'].map(lin), MEN = ['#f1f0eb', '#dfe8f2', '#c3d3e6', '#e8dcc6', '#aebfa8', '#8fa7c4'].map(lin);
const KIDS = ['#ff6b52', '#ffc23d', '#38a5d8', '#58b56a', '#f1f0eb', '#7a68c9', '#f08a3c', '#2fb7ad'].map(lin), KIP = ['#101216', '#1f2a44', '#2f5fa8', '#7a2323'].map(lin), COAT = ['#2a2d35', '#36415c', '#4d5058'].map(lin);
/** kind: man / bochur / kid / staff */
export function look(kind, r) {
  const p = (a) => a[Math.floor(r() * a.length)], kid = kind === 'kid', L = { kind: kind === 'staff' ? 'man' : kind, flags: 0, skin: p(SKIN), hair: r() * 0.12, pants: p(PANT), acc: p(KIP), h: kid ? 1.08 + r() * 0.34 : 1.68 + r() * 0.16, shirt: kid ? p(KIDS) : p(MEN) };
  if (kind === 'staff') { L.shirt = lin('#d9342b'); L.acc = lin('#f5b51e'); L.flags = FL.CAP | FL.TUCK | (r() < 0.5 ? FL.BEARD : 0); return pedBody(L); }
  if (kid) { L.flags = FL.KIPPAH | (r() < 0.5 ? FL.PEOT : 0) | (r() < 0.35 ? FL.TZITZIT : 0) | (r() < 0.35 ? FL.CAP : 0); if (L.flags & FL.CAP) { L.flags &= ~FL.KIPPAH; L.acc = p(KIDS); } return pedBody(L); }
  const u = r(); if (u < 0.3) { L.flags |= FL.JACKET; L.coat = p(COAT); L.shirt = MEN[0]; } else if (u < 0.45) { L.flags |= FL.SWEATER; L.coat = p(MEN); } else L.flags |= FL.TUCK;
  if (kind === 'old') { L.hair = 0.85; L.h = 1.68; L.flags |= FL.BEARD | FL.LONG; }
  L.flags |= r() < 0.4 ? FL.HAT : FL.KIPPAH; if (L.flags & FL.HAT) L.acc = lin('#15161a'); if (kind === 'man' && r() < 0.7) L.flags |= FL.BEARD; if (r() < 0.3) L.flags |= FL.GLASSES; if (r() < 0.15) L.flags |= FL.BAG;
  L.style = STYLE.PLAIN; return pedBody(L);
}

// רשת השבילים (צומת: [x, z]) — רק על הדק הפנוי
const N = [[882, 1494], [872, 1492], [866.5, 1492], [858, 1492], [846, 1492], [834, 1492], [822, 1492], [810, 1492], [799, 1492], // 0–8 הרחוב
  [835, 1484], [835, 1464], [835, 1436], [835, 1412], [798.5, 1464], [798.5, 1435], [798.5, 1413], [860, 1464], [860, 1434], [860, 1413], [816, 1463.5], [848, 1463.5], [848, 1433], [822, 1412], // 9–22
  [869, 1489], [869, 1468], [869, 1436], [869, 1405], [883, 1405], [883, 1431], [883.8, 1470], [812, 1411.5]]; // 23–30
const E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [8, 13], [13, 14], [14, 15], [3, 16], [16, 17], [17, 18], [13, 19], [19, 10], [10, 20], [20, 16], [14, 11], [11, 21], [21, 17], [12, 22], [22, 30], [30, 15], [12, 18], [1, 23], [23, 24], [24, 25], [25, 26], [26, 27], [27, 28], [25, 28], [23, 29], [16, 24], [18, 26]];
export const PATHS = { N, E };

export function createCrowd({ group, onNight }) {
  void onNight;
  const M = makePedMeshes(MAXN, MAXF, 'funpark-people'), r = rnd(8142), adj = N.map(() => []);
  for (const [a, b] of E) { adj[a].push(b); adj[b].push(a); }
  PED_CROWDS.add(M.near); PED_CROWDS.add(M.far); group.add(M.near, M.far); M.near.visible = M.far.visible = false;
  const walkers = [], stand = [], riders = [];
  // משפחות: אבא ועוד 1–2 ילדים שהולכים לידו (מיקום יחסי), ובחורים בזוגות
  for (let i = 0; i < 17; i++) {
    const a = Math.floor(r() * N.length), b = adj[a][Math.floor(r() * adj[a].length)], pair = r() < 0.2, w = { a, b, t: r(), v: 0.75 + r() * 0.45, wait: r() < 0.3 ? r() * 9 : 0, x: 0, z: 0, yaw: 0, side: (r() - 0.5) * 2.2, m: [] };
    w.m.push({ L: look(pair ? 'bochur' : 'man', r), dx: 0, dz: 0, ph: r() * 6 });
    const kids = pair ? 1 : 1 + Math.floor(r() * 2.3); for (let k = 0; k < kids; k++) w.m.push({ L: look(pair ? 'bochur' : 'kid', r), dx: k === 0 ? 0.62 : -0.58 - (k - 1) * 0.2, dz: k === 2 ? -0.7 : -0.1 - r() * 0.2, ph: r() * 6 });
    walkers.push(w);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), base = new THREE.Matrix4(), loc = new THREE.Matrix4(), dir = new THREE.Vector3();
  const moving = []; let odd = false; // מי שזז: בכל פריים שני מתעדכן רק המקום שלו, בלי התנוחה ובלי להעלות את שאר הנתונים
  let i = 0, j = 0, cx = 0, cy = 0, cz = 0, cap = 1, wide = -1;
  const slot = (d) => { if (d < NEAR && i < MAXN) return [M.near, i++]; if (j < Math.min(MAXF, cap)) return [M.far, j++]; return null; };
  const seen = (x, z, d) => d < 6 || (x - cx) * dir.x + (z - cz) * dir.z > (d < 20 ? -4 : d * wide); // wide — חצי זווית של 60 מעלות, כשלא מביטים חזק למעלה או למטה
  const put = (x, y, z, yaw, L, ph, amp, pose, head) => {
    const d = Math.hypot(x - cx, z - cz); if (d > RANGE || !seen(x, z, d)) return; const o = slot(d); if (!o) return;
    const k = L.h / 1.75; m.compose(p.set(x, y, z), q.setFromAxisAngle(up, yaw), s.set(k, k, k)); m.toArray(o[0].instanceMatrix.array, o[1] * 16); putPed(o[0].geometry.attributes, o[1], L, ph, amp, pose, head); return o;
  };
  let lastShare = -1;
  const place = (o, me, at, fresh) => { // נוסע בכלי: המקום במושב קבוע, ולכן מחושב פעם אחת
    if (!fresh) o.getM(base); if (!o.seat) { const k = o.L.h / 1.75; o.seat = new THREE.Matrix4().compose(p.set(o.st[0], o.st[1] - o.L.hip * k, o.st[2]), q.setFromAxisAngle(up, o.st[3] ? 0 : Math.PI), s.set(k, k, k)); }
    loc.multiplyMatrices(base, o.seat).toArray(me.instanceMatrix.array, at * 16);
  };
  const C = {
    walkers, stand, riders, rnd: r,
    /** עומד במקום קבוע: pose 0 עומד, 1 יושב, 2 ידיים למעלה, 4 מנופף */
    addStand(x, z, yaw, kind, pose = 0, y = F, on = null) { const o = { x, y, z, yaw, L: look(kind, r), pose, ph: r() * 6, on }; stand.push(o); return o; },
    /** נוסעים: bones.get(k) נותן את מטריצת הכלי; seats — [x, y, z, הפוך]; skip(i) — המושב פנוי */
    addRiders(getM, seats, on, o = {}) { seats.forEach((st, n) => { if (o.full != null && r() > o.full) return; const L = look(o.kind || (r() < 0.6 ? 'kid' : r() < 0.6 ? 'man' : 'bochur'), r); L.flags &= ~(FL.HAT | FL.BAG); if (!(L.flags & (FL.CAP | FL.KIPPAH))) L.flags |= FL.KIPPAH; riders.push({ getM, st, on, n, L, ph: r() * 6, wave: o.wave || null }); }); },
    step(dt, who) { // who — השחקן: עוצרים לפניו
      for (const w of walkers) {
        const A = N[w.a], B = N[w.b], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
        if (w.wait > 0) { w.wait -= dt; w.go = 0; } else {
          const nx = w.x + Math.sin(w.yaw) * 1.1 - who.x, nz = w.z + Math.cos(w.yaw) * 1.1 - who.z, block = who.on && nx * nx + nz * nz < 0.9; w.go = block ? 0 : 1; if (!block) w.t += (w.v * dt) / L;
          if (w.t >= 1) { const next = adj[w.b].filter((k) => k !== w.a || adj[w.b].length === 1), k = next[Math.floor(r() * next.length)]; w.a = w.b; w.b = k; w.t = 0; if (r() < 0.24) w.wait = 3 + r() * 9; continue; }
        }
        const x = A[0] + (B[0] - A[0]) * w.t - uz * w.side * 0.8, z = A[1] + (B[1] - A[1]) * w.t + ux * w.side * 0.8, e = 1 - Math.exp(-3 * dt);
        if (!w.x) { w.x = x; w.z = z; } w.x += (x - w.x) * e; w.z += (z - w.z) * e;
        const yaw = Math.atan2(ux, uz); let d = yaw - w.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); w.yaw += d * Math.min(1, dt * 4);
        for (const q2 of w.m) q2.ph += (w.go ? w.v : 0) * dt * (4.4 / (q2.L.h / 1.6));
      }
    },
    frame(night, t, cam, fwd, share = 1) {
      odd = !odd && share === lastShare && moving.length > 0; lastShare = share;
      if (odd) { for (const o of moving) if (o.st) place(o, o.me, o.at); else { const w = o.w, a = o.a, c = Math.cos(w.yaw), sn = Math.sin(w.yaw), k = a.L.h / 1.75; m.compose(p.set(w.x + a.dx * c + a.dz * sn, F, w.z - a.dx * sn + a.dz * c), q.setFromAxisAngle(up, w.yaw), s.set(k, k, k)); m.toArray(o.me.instanceMatrix.array, o.at * 16); } for (const me of [M.near, M.far]) if (me.count) me.instanceMatrix.needsUpdate = true; return; }
      moving.length = 0;
      cx = cam.x; cy = cam.y; cz = cam.z; dir.copy(fwd); wide = Math.abs(fwd.y) < 0.4 && fwd.x * fwd.x + fwd.z * fwd.z > 0.01 ? 0.5 : -1; dir.y = 0; if (dir.lengthSq() < 0.01) dir.set(0, 0, 0); else dir.normalize(); void cy;
      i = 0; j = 0; cap = Math.round(MAXF * share); M.material.userData.time.value = t; M.material.userData.glow.value = night > 0.5 ? 0.16 : 0;
      if (Math.hypot(cx - 840, cz - 1452) < RANGE + 110) {
        // קודם מי שעומד ונוסע, ואז המטיילים; ב-low פחות מטיילים
        if (share > 0.2) for (const o of stand) if (!o.on || o.on()) put(o.x, o.y - (o.pose === 1 ? 0 : 0), o.z, o.yaw, o.L, o.ph, 0, o.pose, Math.sin(t * 0.35 + o.ph) * 0.45);
        if (share > 0.2) for (const o of riders) { // סגור — אין תורים ואין נוסעים
          if (!o.on(o.n)) continue; o.getM(base); const e = base.elements, d = Math.hypot(e[12] - cx, e[13] - cy, e[14] - cz); if (d > RIDE || !seen(e[12], e[14], d)) continue; const sl = slot(d); if (!sl) continue;
          place(o, sl[0], sl[1], true); o.me = sl[0]; o.at = sl[1]; moving.push(o);
          putPed(sl[0].geometry.attributes, sl[1], o.L, o.ph, 0, 1, Math.sin(t * 0.8 + o.ph) * 0.5);
        }
        const n = Math.ceil(walkers.length * share);
        for (let k = 0; k < n; k++) { const w = walkers[k], c = Math.cos(w.yaw), sn = Math.sin(w.yaw); for (const a of w.m) { const o = put(w.x + a.dx * c + a.dz * sn, F, w.z - a.dx * sn + a.dz * c, w.yaw, a.L, a.ph, w.go ? 0.85 : 0, 0, w.go ? 0 : Math.sin(t * 0.4 + a.ph) * 0.6); if (o && w.go && Math.hypot(w.x - cx, w.z - cz) < 45) { const v = (a.rec ||= { w, a, me: null, at: 0 }); v.me = o[0]; v.at = o[1]; moving.push(v); } } }
      }
      for (const [me, c] of [[M.near, i], [M.far, j]]) { me.count = c; me.visible = c > 0; if (!c) continue; me.instanceMatrix.needsUpdate = true; for (const k of PED_ATTRS) me.geometry.attributes[k].needsUpdate = true; }
    },
    stats: () => ({ near: i, far: j, walkers: walkers.reduce((n, w) => n + w.m.length, 0), stand: stand.length, riders: riders.length }),
  };
  void PARK;
  return C;
}

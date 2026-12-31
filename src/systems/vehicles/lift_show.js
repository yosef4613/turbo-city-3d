// מתקן ההרמה של ההתקנה (r8-tuning): שני עמודים וזרועות (לאופנוע וטרקטורון — שולחן הרמה), מכונאי שעובד ועגלת כלים.
// הכול בחומר הפרטים של הרכבים — בלי תוכנית שיידר חדשה; קיים רק בזמן ההתקנה (economy/install.js מפעיל).
//   const L = vehicles.liftShow({ x, y, z, heading, len, w, form, h }); L.set(k) — 0 למטה … 1 למעלה · L.work(t, at) — המכונאי
//   at: 'front' | 'rear' | 'side' | 'wheel' | 'top' · L.spark(on) · L.dispose()
import * as THREE from 'three';
import { GeoBuilder, lin } from './geo.js';
import { detailMaterial } from './materials.js';

const m = (c, me = 0, r = 0.6) => ({ c: lin(c), mr: [me, r] });
const YEL = m('#d9b52c', 0.1, 0.4), DRK = m('#2b2f34', 0.3, 0.5), RED = m('#c8312b', 0.1, 0.4), GRN = m('#4cd17b'), STL = m('#aab0b6', 0.85, 0.3), RUB = m('#17181a', 0, 0.85), SUIT = m('#2d5f8a', 0, 0.8), SUITD = m('#234b6d', 0, 0.85), SKIN = m('#c99673', 0, 0.7), HAIR = m('#2e241d', 0, 0.9), BOOT = m('#1e1a16', 0, 0.7), GOLD = m('#F5B700', 0, 0.6);
const SX = [-1, 1];

function man() {
  const parts = { body: new GeoBuilder(3000), leg0: new GeoBuilder(700), leg1: new GeoBuilder(700), arm0: new GeoBuilder(700), arm1: new GeoBuilder(700) }, b = parts.body;
  b.sweep([[0, 0.88, 0], [0, 1.0, 0], [0, 1.25, 0], [0, 1.38, 0], [0, 1.46, 0]], [[0.165, 0.115], [0.172, 0.12], [0.2, 0.125], [0.18, 0.108], [0.075, 0.07]], SUIT, { seg: 12, cap0: true, cap1: true });
  b.cbox(0, 0.945, 0, 0.35, 0.05, 0.25, 0.02, m('#2a2119')); b.cbox(0.17, 0.87, -0.02, 0.05, 0.15, 0.1, 0.01, m('#5a4028')); b.cbox(-0.08, 1.26, -0.122, 0.1, 0.035, 0.01, 0.003, GOLD);
  b.sweep([[0, 1.44, 0.005], [0, 1.54, 0]], [0.055, 0.052], SKIN, { seg: 8 });
  b.sweep([[0, 1.52, -0.012], [0, 1.57, -0.008], [0, 1.64, 0], [0, 1.72, 0.002], [0, 1.76, 0.004]], [[0.05, 0.06], [0.078, 0.09], [0.088, 0.105], [0.088, 0.106], [0.06, 0.08]], SKIN, { seg: 12, cap0: true, cap1: true });
  b.sweep([[0, 1.5, -0.04], [0, 1.55, -0.022], [0, 1.6, -0.01]], [[0.035, 0.045], [0.08, 0.09], [0.091, 0.1]], HAIR, { seg: 10, cap0: true }); // זקן
  b.sweep([[0, 1.69, 0.004], [0, 1.75, 0.004], [0, 1.8, 0.006]], [[0.097, 0.116], [0.098, 0.117], [0.07, 0.088]], SUITD, { seg: 12, cap1: true }); b.cbox(0, 1.695, -0.15, 0.15, 0.014, 0.1, 0.005, SUITD);
  b.cbox(0, 1.61, -0.11, 0.026, 0.045, 0.034, 0.01, SKIN); for (const s of SX) b.cbox(s * 0.034, 1.655, -0.103, 0.022, 0.012, 0.01, 0.003, BOOT);
  // הרגליים על ציר הירך, הזרועות על ציר הכתף
  for (const [k, s] of [['leg0', -1], ['leg1', 1]]) { const g = parts[k]; g.sweep([[0, 0.02, 0], [0, -0.4, 0.01], [0, -0.84, 0]], [[0.09, 0.105], [0.072, 0.08], [0.06, 0.068]], SUITD, { seg: 10 }); g.cbox(0, -0.87, -0.045, 0.1, 0.09, 0.27, 0.03, BOOT); void s; }
  for (const k of ['arm0', 'arm1']) { const g = parts[k]; g.sweep([[0, 0.03, 0], [0, -0.27, 0.01], [0, -0.52, 0]], [0.062, 0.05, 0.04], SUIT, { seg: 10, cap0: true }); g.sweep([[0, -0.52, 0], [0, -0.62, -0.01]], [[0.034, 0.04], [0.028, 0.045]], SKIN, { seg: 8, cap1: true }); }
  const t = parts.arm1; t.cbox(0, -0.64, -0.13, 0.05, 0.075, 0.22, 0.012, RED); t.cyl(0, -0.64, -0.29, 0.02, 0.014, 0.12, 'z', STL, 8); // מברגת אימפקט
  return parts;
}

export function createLiftShow(o) {
  const mat = detailMaterial(null), root = new THREE.Group(), arms = new THREE.Group(), geos = [], bike = !!o.form, W = o.w, x0 = W / 2 + 0.42;
  const add = (g, to) => { const G = g.build('detail'); g.release(); geos.push(G); const q = new THREE.Mesh(G, mat); q.castShadow = true; q.receiveShadow = true; to.add(q); return q; };
  root.name = 'tune-lift'; root.position.set(o.x, o.y, o.z); root.rotation.y = -o.heading; root.add(arms);
  const f = new GeoBuilder(4000), a = new GeoBuilder(3000), H = o.h, L = o.len;
  if (bike) { // שולחן הרמה: משטח, מסילת גלגל ומספריים
    f.cbox(0, 0.025, 0, 0.62, 0.05, L * 0.8, 0.012, DRK); a.cbox(0, 0.03, 0, 0.7, 0.06, L + 0.25, 0.015, YEL); a.cbox(0, 0.064, 0, 0.2, 0.012, L + 0.1, 0.004, DRK); a.cbox(0, 0.13, -L / 2 - 0.02, 0.24, 0.16, 0.06, 0.02, RED);
  } else {
    for (const s of SX) {
      f.cbox(s * x0, 0.03, 0, 0.6, 0.06, 0.9, 0.015, DRK); f.cbox(s * x0, 1.55, 0, 0.26, 3.1, 0.42, 0.03, YEL); f.cbox(s * (x0 - 0.135), 1.5, 0, 0.012, 2.8, 0.1, 0.004, RUB);
      f.cbox(s * (x0 + 0.02), 1.3, -0.3, 0.26, 0.62, 0.18, 0.02, RED); f.cbox(s * (x0 + 0.02), 1.42, -0.395, 0.07, 0.07, 0.02, 0.006, GRN);
      a.cbox(s * (x0 - 0.05), 0.16, 0, 0.2, 0.3, 0.52, 0.02, DRK);
      const zz = Math.min(1.35, L * 0.27), xp = W * 0.34;
      for (const q of SX) { a.sweep([[s * (x0 - 0.12), 0.09, q * 0.16], [s * xp, 0.09, q * zz]], [[0.055, 0.035, 4], [0.05, 0.03, 4]], YEL, { seg: 8, cap0: 'flat', cap1: 'flat', ref: [0, 0, 1] }); const pt = Math.max(0.15, (o.gc || 0.2) + 0.012); a.cyl(s * xp, (0.1 + pt) / 2, q * zz, 0.085, 0.075, pt - 0.1, 'y', RUB, 12); } // הכריות מגיעות עד תחתית הרכב
    }
    f.cbox(0, 3.16, 0, x0 * 2 + 0.3, 0.12, 0.26, 0.03, DRK);
  }
  // עגלת כלים בצד, וקופסה של החלק על הרצפה
  const tx = x0 + 1.05, tz = -0.9; f.cbox(tx, 0.52, tz, 0.5, 0.72, 0.72, 0.025, RED); for (let k = 0; k < 4; k++) { f.cbox(tx - 0.252, 0.3 + k * 0.16, tz, 0.012, 0.13, 0.64, 0.004, m('#a82620', 0.1, 0.4)); f.cbox(tx - 0.265, 0.34 + k * 0.16, tz, 0.014, 0.014, 0.4, 0.004, STL); } f.cbox(tx, 0.89, tz, 0.54, 0.02, 0.76, 0.006, RUB);
  for (const [dx, dz, l] of [[0.05, -0.2, 0.3], [0.12, 0.05, 0.24], [-0.1, 0.15, 0.2]]) f.cbox(tx + dx, 0.91, tz + dz, 0.03, 0.02, l, 0.005, STL); for (const s of SX) for (const q of SX) f.cyl(tx + s * 0.18, 0.08, tz + q * 0.28, 0.07, 0.07, 0.04, 'x', RUB, 10);
  const box = m('#b98d58', 0, 0.85); f.cbox(tx - 0.1, 0.17, tz + 1.05, 0.62, 0.34, 0.46, 0.01, box); f.cbox(tx - 0.1, 0.342, tz + 1.05, 0.62, 0.006, 0.07, 0.002, m('#d9c08a'));
  add(f, root); add(a, arms);
  // רגלי המספריים של השולחן: נפתחות עם הגובה
  const legs = [], LEG = Math.min(1.5, L * 0.66);
  if (bike) for (const s of SX) for (const q of SX) { const g = new GeoBuilder(300), e = new THREE.Group(); g.cbox(0, 0, 0, 0.035, 0.06, LEG, 0.01, q > 0 ? DRK : RED); add(g, e); e.position.x = s * (q > 0 ? 0.25 : 0.21); e.userData.q = q; root.add(e); legs.push(e); }
  // המכונאי
  const M = man(), body = new THREE.Group(), P = {}; root.add(body); add(M.body, body);
  for (const [k, x, y] of [['leg0', -0.095, 0.88], ['leg1', 0.095, 0.88], ['arm0', -0.225, 1.37], ['arm1', 0.225, 1.37]]) { const g = new THREE.Group(); g.position.set(x, y, 0); add(M[k], g); body.add(g); P[k] = g; }
  // מקומות העבודה (מקומי; החרטום ב-‎-z): [x, z, פונה אל x, פונה אל z, גובה הידיים]
  const hw = W / 2 + (bike ? 0.42 : 0.34), at = {
    front: [0.32, -L / 2 - 0.55, 0.1, 0, 0.6], rear: [0.3, L / 2 + 0.58, 0.1, 0, 0.9], back: [0.3, L / 2 + 0.58, 0.1, 0, 0.35], side: [bike ? hw : hw + 0.12, L * 0.1, 0, L * 0.1, 0.3], wheel: [hw + 0.2, -L * 0.29, 0, -L * 0.29, 0.35], top: [hw + 0.1, L * 0.12, 0, L * 0.12, 1.5],
  };
  const home = [tx - 0.75, tz + 0.1], cur = { x: home[0], z: home[1], yaw: 0, ph: 0 }, turn = (d) => Math.atan2(Math.sin(d), Math.cos(d));
  function pose(dt, tgt, busy, t) {
    const dx = tgt[0] - cur.x, dz = tgt[1] - cur.z, d = Math.hypot(dx, dz), go = d > 0.04; cur.go = go;
    if (go) { const v = Math.min(d, dt * 1.7); // לא עוברים דרך הרכב: קודם לאורך הצד
      cur.x += (dx / d) * v; cur.z += (dz / d) * v; cur.ph += v * 4.6; cur.yaw += turn(Math.atan2(dx, -dz) - cur.yaw) * Math.min(1, dt * 9); } else cur.yaw += turn(Math.atan2(tgt[2] - cur.x, -(tgt[3] - cur.z)) - cur.yaw) * Math.min(1, dt * 9);
    const w = go ? Math.sin(cur.ph) * 0.55 : 0; P.leg0.rotation.x = w; P.leg1.rotation.x = -w;
    // הידיים אל גובה העבודה (הרכב מורם): זווית הכתף לפי הגובה, עם רטט קטן של המברגת
    const reach = Math.max(0.35, Math.min(2.7, Math.PI / 2 + Math.asin(Math.max(-1, Math.min(1, ((busy ? tgt[4] : 0.9) - 1.37) / 0.66)))));
    if (go) { P.arm0.rotation.x = -w * 0.8; P.arm1.rotation.x = w * 0.8; } else { P.arm1.rotation.x = busy ? reach + Math.sin(t * 46) * 0.018 + Math.sin(t * 2.4) * 0.09 : 0.25; P.arm0.rotation.x = busy ? reach - 0.12 + Math.sin(t * 1.7) * 0.08 : 0.2; }
    body.position.set(cur.x, go ? Math.abs(Math.cos(cur.ph)) * 0.02 : 0, cur.z); body.rotation.y = -cur.yaw; body.rotation.x = busy && !go && reach < 1.3 ? -0.12 : 0;
    return !go;
  }
  // המסלול אל מקום העבודה: דרך הצד, לא דרך הרכב
  let path = null, key = '';
  return {
    group: root, set(k) { arms.position.y = k * H; for (const e of legs) { const y = k * H; e.position.y = 0.03 + y / 2; e.rotation.x = e.userData.q * Math.asin(Math.min(0.95, y / LEG)); } },
    /** dt, t, at — מקום העבודה ('front'…) או null (חוזר לעגלה). מחזיר true כשהוא עומד שם */
    work(dt, t, where, lift) {
      const q = where ? at[where] || at.side : [home[0], home[1], tx, tz, 0.95];
      if (key !== String(where)) { key = String(where); const side = hw + 0.5; path = where && Math.abs(q[0]) < hw ? [[side, cur.z, 0, 0, 1], [side, q[1], 0, 0, 1], q] : [[side, cur.z, 0, 0, 1], q]; if (!where) path = [[side, cur.z, 0, 0, 1], q]; }
      const p = path[0], tgt = path.length > 1 ? p : [q[0], q[1], q[2], q[3], q[4] + (lift || 0)], ok = pose(dt, tgt, path.length === 1 && !!where, t);
      if (ok && path.length > 1) { path.shift(); return false; }
      return ok && path.length === 1;
    },
    /** דמות אמיתית במקום המכונאי המצויר (economy/install.js): מסתירים אותו, והיא הולכת במסלול שלו. מחזיר את המקום בעולם */
    ghost(on) { body.visible = !on; },
    man(out) { const s = Math.sin(root.rotation.y), c = Math.cos(root.rotation.y); out.x = root.position.x + cur.x * c + cur.z * s; out.z = root.position.z - cur.x * s + cur.z * c; out.heading = o.heading + cur.yaw; out.state = cur.go ? 'walk' : 'stand'; out.speed = 1.7; return out; },
    /** מקום הידיים בעולם — לניצוצות ולקול */
    hand(out) { return P.arm1.localToWorld(out.set(0, -0.64, -0.34)); },
    dispose() { root.removeFromParent(); for (const g of geos) g.dispose(); },
  };
}

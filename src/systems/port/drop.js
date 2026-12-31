// נמל — הפריקה בעיר (r7-port): מה שרואים כשמשאית עומדת ביעד. הכול בשכבה המשותפת (view.extra), ורק עד 170 מ'.
//   pallet — משאית חלוקה: עובד מוריד משטחים במעלית ומכניס אותם בדלת · car — מוביל רכבים: מכונית אחרי מכונית יורדת ונכנסת
//   (load — אותו דבר הפוך, במגרש שליד ספינת הרכבים) · hose — מכלית: צינור ועובד לידו
import { offload } from '../../core/interior_offload.js';
import * as THREE from 'three';
import * as TM from './trailer_mesh.js';

const T_CAR = 9.5, T_PAL = 13, T_HOSE = 26, SHOW = 170, NEAR = 75;
export const CAR_COLS = ['#c3271f', '#1f5fa8', '#e9ecec', '#2b2f33', '#efb310', '#2f7d5b', '#9aa3a8'];
/** המקומות על מוביל הרכבים: [לאורך (קדימה), גובה, הטיה] — כמו carrierPlan ב-vehicles/trim_trucks.js */
export const CAR_SLOTS = [[-2.93, 0.96, 0], [0.98, 0.96, 0], [-2.71, 2.54, 0], [1.95, 2.54, 0]];

export function createDrops({ groundAt }) {
  const live = [], ids = {}, col = CAR_COLS.map((c) => new THREE.Color(c)), PC = ['#c98f4e', '#b9c4cc', '#d9b27a'].map((c) => new THREE.Color(c));
  let built = false;
  const mkS = { car: TM.newCar, ...Object.fromEntries(TM.DECK.map((t, i) => ['deck' + i, () => TM.deckCar(t)])), pallet: TM.palletLoad, m0: () => TM.worker(0), m1: () => TM.worker(0.2), m2: () => TM.worker(-0.2), hose: TM.hose };
  const shape = (K, n) => { if (ids[n] !== undefined) return ids[n]; if (built) return -1; built = true; const P = mkS[n](); ids[n] = K.F.shape(P); for (const p of P) p.g.dispose(); return ids[n]; };
  // הדגם האמיתי נבנה ב-Worker; עד שהוא מגיע — הפשוט
  const asked = {}, ask = (n, type) => { if (asked[n]) return; asked[n] = true; offload('port.deck', { type }).then((P) => { for (const p of P) p.g.computeBoundingSphere(); mkS[n] = () => P; asked[n] = 2; }, () => { asked[n] = 2; }); };
  const deck = (K, k, d2) => { const i = k % TM.DECK.length, n = 'deck' + i; if (d2 < NEAR * NEAR && ids[n] === undefined) ask(n, TM.DECK[i]); const id = d2 < NEAR * NEAR && (ids[n] !== undefined || asked[n] === 2) ? shape(K, n) : -1; return id >= 0 ? id : shape(K, 'car'); }; // מקרוב הדגם האמיתי, ומרחוק הפשוט
  const ss = (a, b, t) => { const f = Math.max(0, Math.min(1, (t - a) / (b - a))); return f * f * (3 - 2 * f); };
  const at = { x: 0, y: 0, z: 0, h: 0, p: 0 };
  const W = (d, u, n, y, h = 0, p = 0) => { const s = Math.sin(d.h), c = Math.cos(d.h); at.x = d.x + s * u + c * n; at.z = d.z - c * u + s * n; at.y = y; at.h = d.h + h; at.p = p; return at; };
  // מכונית: מהמקום שלה על המוביל, אחורה וברמפה אל הכביש, ואז קדימה וימינה אל הדלת. f — 0..1
  function carPose(d, stow, f) {
    const [u0, y0] = CAR_SLOTS[stow], tail = -d.L / 2 + 1.6, foot = -d.L / 2 - (y0 > 2 ? 6.5 : 3.6), back = -d.L / 2 - 9;
    if (f < 0.5) {
      const u = u0 + (back - u0) * ss(0, 0.5, f), k = u > tail ? 0 : u < foot ? 1 : (tail - u) / (tail - foot);
      return W(d, u, 0, y0 * (1 - k), 0, k > 0 && k < 1 ? Math.atan2(y0, tail - foot) : 0);
    }
    const e = ss(0.5, 1, f), a = e * Math.PI / 2, R = 5.4; // רבע מעגל ימינה, ועוד קצת פנימה
    return e < 0.8 ? W(d, back + Math.sin(a / 0.8) * R, (1 - Math.cos(a / 0.8)) * R, 0, a / 0.8) : W(d, back + R, R + (e - 0.8) * 16, 0, Math.PI / 2);
  }
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), WHITE = new THREE.Color(1, 1, 1);
  const put = (K, id, a, c) => { _e.set(a.p, -a.h, 0); _m.compose(_p.set(a.x, a.y + a.gy, a.z), _q.setFromEuler(_e), _s); K.F.put(id, _m, c); };
  const man = (K, d, u, n, h, walk) => { const a = W(d, u, n, 0, h); a.gy = groundAt(a.x, a.z) + 0.03; put(K, shape(K, walk ? (Math.floor(d.t * 3.2) & 1 ? 'm1' : 'm2') : 'm0'), a, WHITE); };
  return {
    live,
    /** kind: pallet / car / load / hose. t — המשאית (x, z, h, front, back, cars). מחזיר רשומה; done כשנגמר */
    start(kind, t, side = 1) { const d = { kind, t: 0, truck: t, x: t.x, z: t.z, h: t.h, L: t.front + t.back, side, n: kind === 'hose' ? 1 : kind === 'pallet' ? 3 : CAR_SLOTS.length, done: false, seed: t.trips || 0 }; live.push(d); return d; },
    step(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const d = live[i]; d.t += dt;
        const per = d.kind === 'hose' ? T_HOSE : d.kind === 'pallet' ? T_PAL : T_CAR;
        if (d.kind === 'car') d.truck.cars = Math.max(0, d.n - 1 - Math.floor(d.t / per)); else if (d.kind === 'load') d.truck.cars = Math.min(d.n, Math.floor(d.t / per));
        if (d.t >= per * d.n) { d.done = true; live.splice(i, 1); }
      }
    },
    /** המכוניות על המוביל: a — התנוחה של הרכב המצויר */
    cars(K, m, n, seed) { const e = m.elements, d2 = K.d2(e[12], e[14]); for (let i = 0; i < n; i++) { const id = deck(K, i + seed, d2), [u, y] = CAR_SLOTS[CAR_SLOTS.length - 1 - i]; _m.makeTranslation(0, y, -u).premultiply(m); K.F.put(id, _m, col[(i * 3 + seed * 2 + 1) % col.length]); } },
    active(d2) { for (const d of live) if (d2(d.x, d.z) < SHOW * SHOW) return true; return false; },
    draw(K) {
      built = false;
      for (const d of live) {
        if (K.d2(d.x, d.z) > SHOW * SHOW) continue;
        if (d.kind === 'hose') { const a = W(d, -1.2, 0, 0); a.gy = groundAt(d.x + Math.cos(d.h) * 3, d.z + Math.sin(d.h) * 3); if (d.t > 2 && d.t < T_HOSE - 2) put(K, shape(K, 'hose'), a, WHITE); man(K, d, -0.2, 2.5, -Math.PI / 2, false); continue; }
        if (d.kind === 'pallet') {
          const k = Math.floor(d.t / T_PAL), f = (d.t - k * T_PAL) / T_PAL, tail = -d.L / 2 - 0.75; // מעלית, סביב הפינה אל המדרכה, אל הדלת; והעובד חוזר
          const path = (e) => (e < 0.25 ? W(d, tail - e * 4 * 1.0, e * 4 * 1.2, 0, Math.PI * (0.5 + 0.5 * (1 - e * 4))) : W(d, tail - 1 + (e - 0.25) * 4.2, 1.2 + (e - 0.25) * 6.4, 0, Math.PI * 0.36));
          if (f < 0.16) { const a = W(d, tail, 0, 1.05 * (1 - ss(0.02, 0.14, f)), 0); a.gy = groundAt(a.x, a.z) + 0.03; put(K, shape(K, 'pallet'), a, PC[k % 3]); man(K, d, tail - 1.3, 0.2, 0, false); } else if (f < 0.62) {
            const e = (f - 0.16) / 0.46, a = path(e); a.gy = groundAt(a.x, a.z) + 0.03; const x = a.x, z = a.z, h = a.h; put(K, shape(K, 'pallet'), a, PC[k % 3]);
            at.x = x - Math.sin(h) * 1.2; at.z = z + Math.cos(h) * 1.2; at.h = h; at.p = 0; at.y = 0; at.gy = groundAt(at.x, at.z) + 0.03; put(K, shape(K, Math.floor(d.t * 3.2) & 1 ? 'm1' : 'm2'), at, WHITE);
          } else { const e = 1 - (f - 0.62) / 0.38, a = path(e); a.h += Math.PI; a.gy = groundAt(a.x, a.z) + 0.03; if (e < 0.92) put(K, shape(K, Math.floor(d.t * 3.2) & 1 ? 'm1' : 'm2'), a, WHITE); }
          continue;
        }
        const k = Math.floor(d.t / T_CAR), f = d.t / T_CAR - k, stow = d.kind === 'load' ? d.n - 1 - k : k; if (k >= d.n) continue;
        const a = carPose(d, stow, d.kind === 'load' ? 1 - f : f), g0 = groundAt(d.x, d.z), k2 = Math.min(1, a.y / 1); a.gy = (groundAt(a.x, a.z) + 0.04) * (1 - k2) + g0 * k2;
        put(K, deck(K, d.n - 1 - stow + d.seed, K.d2(d.x, d.z)), a, col[((d.n - 1 - stow) * 3 + d.seed * 2 + 1) % col.length]);
        man(K, d, -d.L / 2 - 2, -2.2, Math.PI / 2, false);
      }
    },
  };
}

// האנשים של הצפון (r8-north): הכפר והצופים של הראלי — גברים, בחורים וילדים בלבד. אותה דמות של הולכי הרגל (peds/standers.js),
// רשימה אחת לכל האזור: עד שתי קריאות ציור, ורק עד 150 מ'. מי שהולך או רץ מחושב כאן; בלילה הולכים הביתה.
import { createStanders } from '../../peds/standers.js';
import { F as FL } from '../../peds/mesh.js';

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v * 0.9 + v * 0.1); };
const SKIN = ['#e6c0a0', '#e0b494', '#d8a988', '#cf9f80', '#c99673'].map(hex), SHIRT = ['#f1f0eb', '#f1f0eb', '#cfe0f5', '#e8dcc0', '#a9c6e0'].map(hex), PANT = ['#1b1d22', '#24272e', '#28324a', '#4a4238'].map(hex), KIP = ['#101216', '#15171b', '#1f2a44'].map(hex), COAT = ['#3a3e47', '#43464e', '#36415c'].map(hex);
function look(p, i) {
  const f = (k) => { const s = Math.sin((i + 1) * 91.7 + k * 37.3) * 43758.5; return s - Math.floor(s); }, pick = (a, k) => a[Math.floor(f(k) * a.length)], kid = p.kind === 'kid', old = p.kind === 'old';
  const L = { kind: p.kind, flags: 0, skin: pick(SKIN, 1), hair: old ? 0.75 + 0.2 * f(2) : 0.1 * f(2), shirt: pick(SHIRT, 3), pants: pick(PANT, 4), acc: pick(KIP, 5), h: kid ? 1.16 + 0.24 * f(6) : 1.69 + 0.14 * f(6) };
  if (kid) L.flags = FL.KIPPAH | FL.TUCK | (f(7) < 0.5 ? FL.PEOT : 0) | (f(8) < 0.4 ? FL.TZITZIT : 0);
  else {
    if (f(9) < 0.5 && !p.apron) { L.flags |= FL.JACKET; L.acc = pick(COAT, 10); L.flags |= FL.HAT; } else L.flags |= FL.KIPPAH | FL.TUCK;
    if (p.kind !== 'bochur' && f(11) < 0.85) L.flags |= FL.BEARD; if (old) L.flags |= FL.LONG | (f(12) < 0.5 ? FL.GLASSES : 0); if (p.bag) L.flags |= FL.BAG;
    if (p.apron) { L.flags |= FL.VEST; L.coat = hex('#2f6b46'); }
  }
  return L;
}
export function createPeople(list, env, label = 'north-people') {
  const P = list.map((p, i) => ({ x: p.x, z: p.z, y: p.y ?? env.H(p.x, p.z) + 0.02, yaw: Math.PI - p.h, L: look(p, i), sit: !!p.sit, pose: p.pose || 0, hidden: false, ph: i, amp: 0 })), S = createStanders(P, label);
  const walks = list.map((p) => { if (!p.walk) return null; const s = [0]; for (let i = 1; i < p.walk.length; i++) s.push(s[i - 1] + Math.hypot(p.walk[i][0] - p.walk[i - 1][0], p.walk[i][1] - p.walk[i - 1][1])); return { P: p.walk, s, d: p.at || 0, dir: 1, L: s[s.length - 1] }; });
  return {
    group: S.group, count: S.count, list: P,
    /** tod — השעה; cheer — הראלי רץ: הצופים מנופפים */
    step(dt, tod, cheer) {
      for (let i = 0; i < P.length; i++) {
        const p = list[i], a = P[i]; a.hidden = tod < (p.from ?? 8) || tod > (p.to ?? 20); if (a.hidden) continue;
        if (p.fan) a.pose = cheer ? (i % 3 ? 4 : 2) : i % 5 === 0 ? 4 : 0;
        if (p.run) { const R = p.run; R.a += (R.v * dt) / R.r; const r = R.r * (1 + 0.16 * Math.sin(R.a * 2.3 + i)), c = Math.cos(R.a), s = Math.sin(R.a); a.x = R.x + c * r; a.z = R.z + s * r; a.y = env.H(a.x, a.z) + 0.02; a.yaw = -R.a; a.ph += dt * 10.5; a.amp = 0.85; }
        const w = walks[i]; if (w) {
          w.d += w.dir * p.v * dt; if (w.d > w.L) { w.d = w.L; w.dir = -1; } else if (w.d < 0) { w.d = 0; w.dir = 1; } let k = 1; while (k < w.s.length - 1 && w.s[k] < w.d) k++;
          const A = w.P[k - 1], B = w.P[k], t = (w.d - w.s[k - 1]) / (w.s[k] - w.s[k - 1] || 1), dx = (B[0] - A[0]) * w.dir, dz = (B[1] - A[1]) * w.dir; a.x = A[0] + (B[0] - A[0]) * t; a.z = A[1] + (B[1] - A[1]) * t; a.y = env.H(a.x, a.z) + 0.06;
          let d = Math.atan2(dx, dz) - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, dt * 5); a.ph += dt * 5.2; a.amp = 0.5;
        }
      }
    },
    frame: S.frame, dispose: S.dispose,
  };
}

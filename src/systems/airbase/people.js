// האנשים של הבסיס (r9-base): חיילים, טייסים, מכונאים ומבקרים. גברים בלבד. אותה דמות של הולכי הרגל (peds/standers.js): עד שתי קריאות ציור, ועד 150 מ'.
import { createStanders } from '../peds/standers.js';
import { F as FL, POSE } from '../peds/mesh.js';
import { BASE, GATE, HANGARS, HQ, MESS, SQUARE } from '../../shared/airbase.js';

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v * 0.9 + v * 0.1); };
const SKIN = ['#e6c0a0', '#e0b494', '#d8a988', '#c99673', '#b98463'].map(hex), OLIVE = ['#6d7050', '#737655', '#666a4a'].map(hex), PILOT = hex('#5f6b52'), BOOT = hex('#5a5c43'), KIP = ['#101216', '#1f2a44', '#3d4a2c'].map(hex), GREY = hex('#5c6670'), HV = hex('#e07a22');
// סוג: s חייל · p טייס · m מכונאי · c מפקד · g שומר
function look(q, i) {
  const f = (k) => { const s = Math.sin((i + 1) * 77.3 + k * 41.9) * 43758.5; return s - Math.floor(s); }, pick = (a, k) => a[Math.floor(f(k) * a.length)], L = { kind: 'man', flags: FL.TUCK, skin: pick(SKIN, 1), hair: 0.08 * f(2), shirt: pick(OLIVE, 3), pants: pick(OLIVE, 3), acc: pick(KIP, 5), h: 1.7 + 0.16 * f(6) }; void BOOT;
  if (q.k === 'p') { L.shirt = L.pants = PILOT; L.flags |= f(7) < 0.5 ? FL.KIPPAH : FL.GLASSES | FL.KIPPAH; } else if (q.k === 'm') { L.shirt = L.pants = GREY; L.flags |= FL.VEST | FL.CAP; L.coat = HV; L.acc = hex('#2f3a48'); } else if (q.k === 'c') { L.flags |= FL.KIPPAH | FL.BEARD; L.h = 1.82; } else if (f(8) < 0.55) { L.flags |= FL.CAP; L.acc = pick(OLIVE, 9); } else L.flags |= FL.KIPPAH;
  if (q.k !== 'm' && f(9) < 0.4) L.flags |= FL.BEARD; if (q.bag) L.flags |= FL.PACK; return L;
}
const E = Math.PI / 2, P = [];
const add = (x, z, h, k = 's', o = {}) => { P.push({ x, z, h, k, ...o }); return P.length - 1; }; // h — לאן פונים: 0 צפון, עם השעון
export const GUARD = add(GATE.x - 3.6, GATE.z - 5.9, E, 'g'); export const CHIEF = add(HQ.x - HQ.w / 2 - 3.4, HQ.z + 3, -E, 'c'); export const TANKER = add(1140, 171, Math.PI, 's', { pose: POSE.TALK }); export const PILOT1 = add(1156, 38, -E, 'p', { pose: POSE.TALK }); export const RANGER = add(1192.5, 409, -E, 's'); export const COOK = add(MESS.x + MESS.w / 2 - 1.6, MESS.z, -E, 's', { pose: POSE.ARRANGE });
add(GATE.x - 3.6, GATE.z + 7.8, E, 'g'); add(1155.2, 36.4, 0.9, 'p'); add(1143, 40, E, 'm', { pose: POSE.POINT }); add(1138.6, 172.4, 1.2, 's'); add(1141.6, 172.8, -1.1, 's', { pose: POSE.TALK });
for (const [i, h] of HANGARS.entries()) { add(h.x - 6, h.z + 9, Math.PI, 'm', { pose: POSE.ARRANGE }); add(h.x + 8, h.z + 2, -E, 'm', { pose: i ? POSE.KNEEL : POSE.POINT }); }
for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) add(SQUARE.x - 10 + j * 4.6, SQUARE.z - 6 + i * 4, 0, 's', { drill: true, from: 7.5, to: 18 }); add(SQUARE.x, SQUARE.z - 17, Math.PI, 'c', { pose: POSE.TALK, from: 7.5, to: 18 });
for (const [i, j, s] of [[0, 0, 1], [0, 0, -1], [1, 1, 1], [2, 0, -1], [2, 1, 1], [3, 0, 1]]) add(MESS.x - 9 + i * 4.6 + s * 0.85, MESS.z - 3.6 + j * 7.2 + (i % 2 ? 1 : -1), -s * E, i % 3 ? 's' : 'p', { sit: true, y: BASE.y + 0.12, pose: POSE.SITTALK });
for (const [i, sd] of [[0, 1], [1, 1], [2, -1]]) add(HQ.x - 6 - 2.4 + i * 1.6, HQ.z - 4.6 + sd * 1.35, sd > 0 ? 0 : Math.PI, i === 1 ? 'p' : 's', { sit: true, y: BASE.y + 0.12, pose: POSE.SITTALK }); add(HQ.x - 7, HQ.z + 6.3, 0, 's', { sit: true, y: BASE.y + 0.12, pose: POSE.SITTALK }); // במפקדה: ישיבה ופקיד הקבלה
for (const w of [[[1242, 80], [1242, 226]], [[1300, 230.5], [1470, 230.5]], [[1062, 226], [1190, 226]], [[1200, 80], [1200, 222]], [[1446, 90], [1446, 222]], [[1284, 140], [1284, 208], [1372, 208], [1372, 140]], [[1100, 70], [1390, 70]]]) add(w[0][0], w[0][1], 0, P.length % 3 ? 's' : 'p', { walk: w, v: 1.25, at: P.length * 7 % 60, bag: P.length % 2 === 0 });
export const COUNT = P.length;

export function createPeople(H) {
  const list = P.map((p, i) => ({ x: p.x, z: p.z, y: p.y ?? H(p.x, p.z) + 0.07, yaw: Math.PI - p.h, L: look(p, i), sit: !!p.sit, pose: p.pose || 0, hidden: false, ph: i, amp: 0 })), S = createStanders(list, 'airbase-people');
  const walks = P.map((p) => { if (!p.walk) return null; const s = [0]; for (let i = 1; i < p.walk.length; i++) s.push(s[i - 1] + Math.hypot(p.walk[i][0] - p.walk[i - 1][0], p.walk[i][1] - p.walk[i - 1][1])); return { P: p.walk, s, d: p.at || 0, dir: 1, L: s[s.length - 1] }; }); let t = 0;
  return {
    group: S.group, frame: S.frame, dispose: S.dispose, at: (i) => list[i],
    face(i, x, z, pose) { const a = list[i]; let d = Math.atan2(x - a.x, z - a.z) - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * 0.12; if (pose != null) a.pose = pose; },
    rest(i) { list[i].yaw = Math.PI - P[i].h; list[i].pose = P[i].pose || 0; },
    step(dt, tod, me) {
      t += dt;
      for (let i = 0; i < list.length; i++) {
        const p = P[i], a = list[i]; a.hidden = p.from != null && (tod < p.from || tod > p.to); if (a.hidden) continue;
        if (p.drill) { const q = (t * 0.25 + 0.0) % 4; a.pose = q < 1 ? 0 : q < 2 ? POSE.UP : q < 3 ? 0 : POSE.CLAP; }
        const w = walks[i]; if (!w) continue;
        const near = me && (me.x - a.x) ** 2 + (me.z - a.z) ** 2 < 5; // לא עוברים דרך השחקן
        if (near) { a.amp = 0; continue; } w.d += w.dir * p.v * dt; if (w.d > w.L) { w.d = w.L; w.dir = -1; } else if (w.d < 0) { w.d = 0; w.dir = 1; } let k = 1; while (k < w.s.length - 1 && w.s[k] < w.d) k++;
        const A = w.P[k - 1], B = w.P[k], u = (w.d - w.s[k - 1]) / (w.s[k] - w.s[k - 1] || 1), dx = (B[0] - A[0]) * w.dir, dz = (B[1] - A[1]) * w.dir; a.x = A[0] + (B[0] - A[0]) * u; a.z = A[1] + (B[1] - A[1]) * u; let d = Math.atan2(dx, dz) - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * Math.min(1, dt * 5); a.ph += dt * 5.4; a.amp = 0.52;
      }
    },
  };
}

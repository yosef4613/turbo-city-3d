// שריפה — האנשים: ארבעה כבאים (גברים) שיורדים מהכבאית, מותחים צינור ומכבים; ומעט עוברי אורח שעומדים ומסתכלים ממרחק בטוח.
// מצוירים עם הולכי הרגל (peds.setCrowd) — אותן רשתות ואותה תוכנית שיידר, בלי קריאת ציור נוספת. הקסדה: צורת כובע ב-peds/mesh.js.
import { makeLook, pedAttrs } from '../peds/sim.js';
import { F, STYLE } from '../peds/mesh.js';

const GOLD = [0.50, 0.33, 0.085], NAVY = [0.018, 0.028, 0.055], RED = [0.52, 0.018, 0.012], WHITE = [0.78, 0.78, 0.74];
const HELD = F.BAG | F.PACK | F.CART | F.UMB | F.PHONE | F.CANE | F.BOOK | F.SHOPBAG;
const TOP = F.JACKET | F.COAT | F.VEST | F.SWEATER | F.TUCK | F.TZITZIT, HEAD = F.HAT | F.CAP | F.KIPPAH | F.BEANIE | F.FLATCAP;

function crewLook(seed, chief) {
  const L = makeLook(seed, false, 'man');
  L.flags = (L.flags & ~(HELD | TOP | HEAD)) | F.SWEATER | F.HAT | F.CAP | F.FLATCAP; L.style = STYLE.HIVIS; L.pat = 0;
  L.h = Math.max(1.72, L.h); L.v = 1.9; L.umb = false;
  L.coat = chief ? WHITE.slice() : GOLD.slice(); L.pants = chief ? NAVY.slice() : GOLD.map((v) => v * 0.82); L.acc = chief ? WHITE.slice() : RED.slice(); L.shirt = NAVY.slice();
  const at = L.at; at.iCoat = [...L.coat, L.style]; at.iPants = [...L.pants, L.leg]; at.iAcc = [...L.acc, L.flags]; at.iShirt = [...L.shirt, 0];
  pedAttrs(L, () => {});
  return L;
}
function watcherLook(seed, i) {
  const L = makeLook(seed, true, ['man', 'teen', 'man', 'kid', 'old', 'man', 'teen'][i % 7]);
  L.flags &= ~(F.CART | F.CANE); if (i === 1) L.flags = (L.flags & ~(F.BAG | F.SHOPBAG | F.BOOK)) | F.PHONE; L.umb = false;
  pedAttrs(L, () => {});
  return L;
}
const man = (look, x, z, y, v) => ({ on: false, x, y, z, yaw: 0, look, ph: Math.random() * 6, amp: 0, headYaw: 0, pose: 0, v, path: null, after: 0, face: null, idle: 0, done: true, then: null });

export function createPeople({ ground, peds }) {
  const list = [];
  let sent = false;
  function send() { if (sent) return; const P = peds(); if (P && P.setCrowd) { P.setCrowd('fire', list); sent = true; } }
  function step(m, dt) {
    if (m.after > 0) { m.after -= dt; if (m.after > 0) return; m.on = true; }
    if (m.path && m.path.length) {
      const q = m.path[0], dx = q[0] - m.x, dz = q[1] - m.z, d = Math.hypot(dx, dz), s = m.v * dt;
      if (d <= Math.max(s, 0.06)) { m.x = q[0]; m.z = q[1]; m.path.shift(); if (!m.path.length) { m.path = null; m.done = true; const f = m.then; m.then = null; if (f) f(m); } } else { m.x += (dx / d) * s; m.z += (dz / d) * s; turn(m, Math.atan2(dx, dz), dt * 9); }
      m.amp += (Math.min(1, m.v / 1.5) - m.amp) * Math.min(1, dt * 8); m.ph = (m.ph + dt * (m.v / (1.45 * (m.look.h / 1.75))) * 6.28319) % 6283;
      m.y += (ground(m.x, m.z) - m.y) * Math.min(1, dt * 12);
    } else { m.amp *= Math.max(0, 1 - dt * 8); if (m.face != null) turn(m, m.face, dt * 5); }
  }
  function turn(m, to, k) { let d = to - m.yaw; d -= Math.round(d / 6.28319) * 6.28319; m.yaw += d * Math.min(1, k); }
  return {
    list,
    crew(x, z, seed) {
      const out = [];
      for (let i = 0; i < 4; i++) { const m = man(crewLook(seed + i * 37, i === 0), x, z, ground(x, z), i === 0 ? 1.7 : 2.0); m.role = ['chief', 'nozzle', 'second', 'pump'][i]; out.push(m); list.push(m); }
      send(); return out;
    },
    watchers(spots, seed) {
      const out = [];
      spots.forEach((s, i) => { const m = man(watcherLook(seed + i * 53, i), s.fx, s.fz, ground(s.fx, s.fz), 1.25 + (i % 3) * 0.15); m.on = true; m.yaw = s.yaw; m.face = s.yaw; m.home = [s.fx, s.fz]; m.go = [s.x, s.z]; m.after = 0; m.path = [[s.x, s.z]]; m.done = false; m.watch = true; out.push(m); list.push(m); });
      send(); return out;
    },
    /** שולח אדם ליעד; face — לאן להסתכל כשמגיעים */
    walk(m, path, face = null, then = null, after = 0) { m.path = path.map((p) => [p[0], p[1]]); m.face = face; m.then = then; m.done = false; if (after > 0) { m.after = after; } else m.on = true; },
    drop(m) { m.on = false; const i = list.indexOf(m); if (i >= 0) list.splice(i, 1); },
    step(dt) { for (let i = 0; i < list.length; i++) step(list[i], dt); },
    clear() { list.length = 0; },
  };
}

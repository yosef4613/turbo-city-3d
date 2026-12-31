// דוכני המשחק (r8-park): קליעה לסל, זריקת טבעות, דיג ברווזונים ופטיש הכוח. בלי מזל ובלי הימור: משלמים על תור (₪10), והלוח אומר לפני
// התשלום בדיוק מה מקבלים על כל תוצאה. מה שקובע — התזמון והכיוון של השחקן. הפרסים — shared/belongings.js (PRIZES), ומופיעים בבית.
import { K } from '../materials.js';
import { F, STALLS, STALL_Z } from './plan.js';
import { C, PL, LIT, GLOW, HUES } from './parts.js';
import { RING_PEGS } from './grounds.js';
import { belongings, itemOf } from '../../../shared/belongings.js';

export const TURN = 10; // ₪ לתור
// tiers: [תוצאה מינימלית, מזהה הפרס] — מהקטן לגדול
export const GAMES = {
  hoops: { name: 'קליעה לסל', unit: 'סלים', shots: 5, tiers: [[2, 'park-bear'], [4, 'park-ball']] },
  rings: { name: 'זריקת טבעות', unit: 'טבעות', shots: 5, tiers: [[2, 'park-pinwheel'], [4, 'park-lion']] },
  ducks: { name: 'דיג ברווזונים', unit: 'ברווזים', shots: 7, tiers: [[3, 'park-duck'], [6, 'park-boat']] },
  hammer: { name: 'פטיש הכוח', unit: 'מטרים', shots: 3, tiers: [[4, 'park-bell'], [6, 'park-cup']] },
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2;

export function createGames({ M, call, prompt, toast, ctx }) {
  const at = Object.fromEntries(STALLS.map((s) => [s.id, s.x])), z0 = STALL_Z;
  // ---- החלקים הנעים ----
  const kBall = M.add('gball', 1, (g) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) { const P = (a, b) => { const t = (a / 6) * Math.PI, q = (b / 10) * TAU; return [Math.sin(t) * Math.cos(q) * 0.125, Math.cos(t) * 0.125, Math.sin(t) * Math.sin(q) * 0.125]; }; g.quadAuto(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), j % 5 ? C.orange : C.dark, LIT); } });
  const kRing = M.add('gring', 1, (g) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU; g.beam(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17, Math.cos(b) * 0.17, 0, Math.sin(b) * 0.17, 0.04, C.yellow, LIT); } });
  const kDone = M.add('gdone', 5, (g, k) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU; g.beam(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17, Math.cos(b) * 0.17, 0, Math.sin(b) * 0.17, 0.04, HUES[k], LIT); } });
  const kDuck = M.add('duck', 8, (g) => { g.cyl(0, -0.04, 0, 0.1, 0.17, 0.09, 9, C.yellow, LIT, { noTop: true }); g.cyl(0, 0.05, 0, 0.17, 0.09, 0.1, 9, C.yellow, LIT); g.cyl(0, 0.13, -0.09, 0.09, 0.08, 0.14, 8, C.yellow, LIT); g.box(0, 0.17, -0.2, 0.08, 0.09, 0.035, 0, C.orange, PL, { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.065, 0.21, -0.15, 0.025, 0.02, 0.025, 0, C.dark, PL); g.beam(0, 0.27, -0.09, 0, 0.33, -0.09, 0.02, C.steel, PL); });
  const kRod = M.add('rod', 1, (g) => { g.beam(0, 0, 0, 0, 0.35, 1.5, 0.035, C.woodD, PL); g.beam(0, 0, 0, 0, -0.55, 0, 0.012, C.dark, PL); g.box(0, -0.62, 0, 0.07, 0.07, 0.07, 0, C.red, LIT, { bottom: true }); });
  const kPuck = M.add('puck', 1, (g) => g.box(0, 0, 0, 0.3, 0.12, 0.22, 0, C.red, GLOW, { bottom: true }));
  const kGauge = M.add('gauge', 1, (g) => { g.box(0, -0.13, 0, 2.1, 0.05, 0.26, 0, C.navy, PL, { bottom: true }); for (const [a, b, c] of [[-1, -0.55, C.red], [-0.55, -0.2, C.yellow], [-0.2, 0.2, C.green], [0.2, 0.55, C.yellow], [0.55, 1, C.red]]) g.box((a + b) / 2, -0.08, -0.03, b - a, 0.03, 0.16, 0, c, GLOW, { bottom: true }); });
  const kMark = M.add('gmark', 1, (g) => g.box(0, -0.17, -0.06, 0.06, 0.04, 0.34, 0, C.white, GLOW, { bottom: true }));
  const kHammer = M.add('ghammer', 1, (g) => { g.beam(0, 0, 0, 0, 1.25, 0, 0.06, C.woodL, PL); g.box(0, 1.2, 0, 0.24, 0.42, 0.24, 0, C.red, LIT, { bottom: true }); });
  void K;
  const G = { id: null, n: 0, score: 0, best: 0, t: 0, m: 0, x: 0, fly: null, over: 0, plays: 0, won: [], last: null }, ducks = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU, out: 0 }));
  let dSpin = 0;

  const prize = (id) => itemOf(id), left = (g) => g.tiers.map(([n, id]) => ({ n, id, item: prize(id), has: belongings.has(id) }));
  /** מה מקבלים — הטקסט המדויק, לפני התשלום */
  const offer = (id) => left(GAMES[id]).map((p) => `${p.n} ${GAMES[id].unit} — ${p.has ? 'כרטיס חינם למתקן' : p.item.name}`).join(' · ');
  const near = (p) => { for (const s of STALLS) if (s.kind === 'game' && Math.abs(p.x - s.x) < 2.5 && p.z > z0 - 2.6 && p.z < z0 + 0.2) return s; return null; };

  function start(id) { Object.assign(G, { id, n: 0, score: 0, best: 0, t: 0, m: 0, x: 0, fly: null, over: 0, ring: 0, last: null }); for (let k = 0; k < 5; k++) M.hide(kDone + k); for (const d of ducks) d.out = 0; G.plays++; ctx.emit('funpark:game', { id }); }
  function finish(save) {
    const g = GAMES[G.id], score = id2score(), t = [...g.tiers].reverse().find(([n]) => score >= n); let msg = `${score} ${g.unit}. לא נורא — עוד תור?`, win = null;
    if (t) { win = t[1]; if (belongings.has(win)) { save.free = (save.free || 0) + 1; msg = `${score} ${g.unit}! זכית בכרטיס חינם למתקן`; } else { belongings.own(win); G.won.push(win); msg = `${score} ${g.unit}! זכית: ${prize(win).name} — מחכה לך בבית`; } call('audio', 'play', 'coin', { volume: 0.8 }); }
    toast(msg, t ? 'gift' : 'pin', 3800); ctx.emit('funpark:prize', { id: G.id, score, prize: win }); G.last = { id: G.id, score, prize: win }; for (const k of [kBall, kRing, kRod, kGauge, kMark, kHammer]) M.hide(k); for (let k = 0; k < 5; k++) M.hide(kDone + k); G.id = null; return G.last;
  }
  const id2score = () => (G.id === 'hammer' ? Math.floor(G.best) : G.score);
  // הקצב: הסמן נע הלוך ושוב; כל זריקה — מעט יותר מהר
  const pace = () => (G.id === 'hammer' ? 2.5 : 1.75) + G.n * 0.16;

  function press() {
    const g = GAMES[G.id]; if (G.fly || G.n >= g.shots) return; G.n++;
    if (G.id === 'hoops') { const e = G.m, hit = Math.abs(e) < 0.2; G.fly = { t: 0, len: 0.85, e, hit }; call('audio', 'play', 'whoosh', { volume: 0.3 }); }
    else if (G.id === 'rings') { let b = 0, d = 9; RING_PEGS.forEach(([a, c], i) => { const q = Math.hypot(a - G.x, (c - G.m * 0.62) * 1.1); if (q < d) { d = q; b = i; } }); G.fly = { t: 0, len: 0.7, hit: d < 0.24, peg: b, z: G.m * 0.62 }; call('audio', 'play', 'whoosh', { volume: 0.25 }); }
    else if (G.id === 'ducks') { let b = -1, d = 9; ducks.forEach((q, i) => { if (q.out) return; const a = q.a + dSpin + Math.PI / 2, e = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (e < d) { d = e; b = i; } }); G.fly = { t: 0, len: 0.8, hit: d < 0.2, duck: b }; }
    else { const s = 1 - Math.abs(G.m), h = 6 * clamp(s * 1.04, 0.08, 1); G.fly = { t: 0, len: 1.7, h, s, hit: h >= 5.9 }; }
  }
  function land(f) {
    if (G.id === 'hammer') { G.best = Math.max(G.best, f.h >= 5.9 ? 6 : f.h); call('audio', 'play', f.hit ? 'ding' : 'clank', { volume: 0.8 }); return; }
    if (f.hit) { if (G.id === 'rings') { const p = RING_PEGS[f.peg]; M.stand(kDone + G.score, at.rings + p[0], F + 0.8 + 0.05 * G.score, z0 + 2.1 + p[1]); } if (G.id === 'ducks') ducks[f.duck].out = 1; G.score++; call('audio', 'play', 'ding', { volume: 0.7 }); } else call('audio', 'play', G.id === 'ducks' ? 'plop' : 'clank', { volume: 0.4 });
  }
  const A = {
    near, offer, start, G, games: GAMES, on: () => !!G.id, press,
    step(dt, inp, save) {
      dSpin = (dSpin + dt * (G.id === 'ducks' ? 0.62 + G.n * 0.05 : 0.35)) % TAU;
      if (!G.id) return null; const g = GAMES[G.id]; G.t += dt; G.m = Math.sin(G.t * pace());
      if (G.id === 'rings') G.x = clamp(G.x + ((inp.down('left') ? 1 : 0) - (inp.down('right') ? 1 : 0)) * 1.3 * dt, -1.6, 1.6); // מסתכלים דרומה: ימין המסך — מערב
      if (G.fly) { const f = G.fly; f.t += dt; if (!f.landed && f.t >= f.len * (G.id === 'hammer' ? 0.35 : 1)) { f.landed = true; land(f); } if (f.t >= f.len + 0.25) { G.fly = null; if (G.n >= g.shots) G.over = 0.5; } }
      if (G.n >= g.shots && !G.fly) { G.over -= dt; if (G.over <= 0) return finish(save); }
      if (G.t > 0.5 && inp.pressed('action')) press();
      const verb = { hoops: 'לזרוק כדור כשהסמן בירוק', rings: 'לזרוק טבעת', ducks: 'להוריד את החכה מעל ברווז', hammer: 'להכות כשהסמן בירוק' }[G.id];
      prompt(G.n >= g.shots ? { keys: [], text: `${id2score()} ${g.unit}` } : { keys: G.id === 'rings' ? ['A', 'D', 'F'] : ['F'], text: verb, sub: `${G.n + 1} מתוך ${g.shots} · ${G.id === 'hammer' ? 'הכי גבוה ' : ''}${id2score()} ${g.unit} · ${offer(G.id)}` });
      return null;
    },
    draw() {
      const x = at.ducks; ducks.forEach((d, i) => { const a = d.a + dSpin; if (d.out) { M.hide(kDuck + i); return; } M.stand(kDuck + i, x + Math.cos(a) * 1.05, F + 0.84 + Math.sin(a * 3) * 0.012, z0 + 2.0 + Math.sin(a) * 1.05, a + Math.PI); });
      const hx = at.hammer; let hy = 0.6; const f = G.fly;
      if (G.id === 'hammer' && f) { const u = f.t - f.len * 0.35; hy = u < 0 ? 0.6 : 0.6 + f.h * Math.max(0, 1 - ((u - 0.5) / 0.5) ** 2) * 0.9; } M.stand(kPuck, hx, F + hy, z0 + 1.45);
      if (!G.id) return; const cx = at[G.id];
      if (G.id !== 'ducks') { const gy = G.id === 'hoops' ? 2.95 : G.id === 'rings' ? 1.35 : 2.4, gz = G.id === 'hammer' ? z0 + 0.95 : G.id === 'rings' ? z0 + 3.05 : z0 + 2.4, gx = G.id === 'hammer' ? cx + 1.75 : cx; /* ליד מגדל הכוח, לא לרוחבו */ M.stand(kGauge, gx, F + gy, gz); M.stand(kMark, gx + G.m, F + gy, gz); }
      if (G.id === 'hoops') { const hoop = [cx - 1.3, F + 1.8, z0 + 2.62]; if (f) { const u = Math.min(1, f.t / f.len), sx = cx - 0.5, sz = z0 - 0.7, sy = F + 1.35, ex = hoop[0] + f.e * 0.75, ez = hoop[2] + (f.hit ? 0 : 0.18), v = f.t > f.len ? (f.t - f.len) * 3 : 0; M.stand(kBall, sx + (ex - sx) * u + (f.hit ? 0 : v * f.e * 0.5), sy + (hoop[1] - sy) * u + 1.5 * 4 * u * (1 - u) * 0.8 - v * 0.9, sz + (ez - sz) * u - (f.hit ? 0 : v * 0.6)); } else M.stand(kBall, cx - 0.5, F + 1.18, z0 + 0.25); }
      if (G.id === 'rings') { if (f) { if (f.hit && f.landed) M.hide(kRing); else { const u = Math.min(1, f.t / f.len), p = f.hit ? RING_PEGS[f.peg] : [G.x, f.z], X = cx + G.x + (p[0] - G.x) * u; M.stand(kRing, X, F + 1.35 + (0.85 - 1.35) * u + 2.4 * u * (1 - u), z0 - 0.4 + (2.5 + p[1]) * u); } } else M.stand(kRing, cx + G.x, F + 1.3, z0 + 0.1); }
      if (G.id === 'ducks') { const u = f ? Math.sin(Math.min(1, f.t / f.len) * Math.PI) : 0; M.stand(kRod, cx, F + 1.75 - u * 0.42, z0 + 0.95, Math.PI); if (f && f.landed && f.hit) { /* הברווז על החכה */ M.stand(kDuck + f.duck, cx, F + 1.05, z0 + 0.95, 0); } }
      if (G.id === 'hammer') { const u = f ? clamp(f.t / (f.len * 0.35), 0, 1) : 0, e = u * u; M.names; const a = -0.5 + e * 1.95; tilt(kHammer, hx, F + 0.42, z0 - 0.5, a); }
    },
    eye(e) { const x = at[G.id], hoop = G.id === 'hoops'; e.x = hoop ? x - 0.9 : x; e.y = F + (G.id === 'ducks' ? 2.25 : 1.85); e.z = z0 - (G.id === 'hammer' ? 5.2 : G.id === 'ducks' ? 0.75 : 1.5); e.fx = 0; e.fy = G.id === 'hammer' ? 0.2 : G.id === 'ducks' ? -0.62 : G.id === 'rings' ? -0.26 : 0.09; e.fz = 1; e.ux = 0; e.uy = 1; e.uz = 0; e.fov = 62; e.shake = 0; return e; },
    out: (id) => ({ x: at[id], z: z0 - 1.6, h: Math.PI }), abort() { for (const k of [kBall, kRing, kRod, kGauge, kMark, kHammer]) M.hide(k); for (let k = 0; k < 5; k++) M.hide(kDone + k); G.id = null; },
    /** לבדיקות: כמה הסמן / הברווז רחוק מהמרכז עכשיו */
    error: () => (G.id === 'ducks' ? Math.min(...ducks.filter((d) => !d.out).map((d) => { const a = d.a + dSpin + Math.PI / 2; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); })) : G.id === 'rings' ? Math.min(...RING_PEGS.map(([a, c]) => Math.hypot(a - G.x, (c - G.m * 0.62) * 1.1))) : Math.abs(G.m)), busy: () => !!G.fly,
  };
  // הפטיש: מוטה סביב ציר X (מהכתף אל הכפתור)
  const f2 = {}; function tilt(k, x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); f2.rx = -1; f2.ry = 0; f2.rz = 0; f2.ux = 0; f2.uy = c; f2.uz = s; f2.tx = 0; f2.ty = -s; f2.tz = c; f2.x = x; f2.y = y; f2.z = z; M.frame(k, f2); }
  A.abort();
  return A;
}

// "סוד המבצר" · 5 הקו העתיק: שלושה ברזים, מים שעולים ויורדים באמת בבור הגדול, והשיט ברפסודה אל הדלת שבאמצע הקיר.
import { CISTERN as C } from '../../../shared/fortress.js';
import { Y, F, W0, SIG, JAR, LADDER, BUCKET, VALVES, valve, levelY, TARGET, OVER } from './data.js';
import { JETTY, LEDGE, RAFT, PANEL, PASS, stairY, SB } from './layout.js';
import { PAL, sig, slab, text, toward } from './kit.js';
import { valveId, giveSeal } from './top.js';

export const ITEMS = {}, SAFE = { a: -35, b: -13.9, y: stairY(-35), d: [1, 0] };
const st = (G) => { const s = G.ls('water', { main: 0, side: 0, set: 0, raft: 0 }); if (s.main == null) Object.assign(s, { main: 0, side: 0, set: 0, raft: 0 }); return s; }, haveAll = (G) => [JAR, LADDER, BUCKET].every((s) => G.has(valveId(s)));
const num = (v) => (Number.isInteger(v) ? String(v) : v % 0.5 === 0 ? `${Math.floor(v)}½` : v.toFixed(2).replace(/0$/, ''));
export const PUZ = {
  water: { id: 'water', zone: 1, at: [-34, -13.9], open: (G) => ['plan', 'stores', 'fires'].every((k) => G.solved(k)), title: 'הקו העתיק', next: (G) => (st(G).set ? 'להביא את המים בדיוק לקו הלבן, 7½. הברזים בירידה לבור' : 'שלושת גלגלי הברז מתאימים ללוח שבירידה אל בור המים'), keep: true,
    hints: ['כשמחברים את שתי הבריכות, שתיהן נעצרות בדיוק באמצע בין הגבהים שהיו להן.', 'תחשוב מהסוף: 7½ הוא האמצע בין 12 ל־3. ואיך מקבלים 3? הוא האמצע בין אפס ל־6.', 'כד, סולם, דלי, סולם, כד, סולם.'], async after(G) { await G.sleep(1400); G.close(); await G.R.line('fort.water.1'); } },
};
export function spots(R) {
  return [
    { id: 'panel', a: PANEL.a, b: PANEL.b, y: PANEL.y, r: 1.5, text: (G) => (st(G).set ? 'להפעיל את הברזים' : 'להתקין את גלגלי הברז'), sub: (G) => (st(G).set || haveAll(G) ? '' : `חסרים ${[JAR, LADDER, BUCKET].filter((s) => !G.has(valveId(s))).length} מתוך 3`), when: (G) => G.solved('gate') && !G.solved('water'), run(G) { const s = st(G); if (!s.set) { const miss = [JAR, LADDER, BUCKET].filter((q) => !G.has(valveId(q))); if (miss.length) { G.say(`על הלוח שלושה סימנים: כד, סולם ודלי. חסר לי ${miss.length === 1 ? 'גלגל הברז של ה' + SIG[miss[0]].n : 'גלגלי ברז'}.`, 'יוסף'); return; } s.set = 7; for (const q of [JAR, LADDER, BUCKET]) G.take(valveId(q)); G.sfx('gear'); G.note('הברזים בבור: כד ממלא את הבריכה הצדדית עד 12. סולם מחבר בין הבריכה לבור עד ששניהם שווים. דלי מרוקן את הבור. מעל 9 הבור גולש. הקו הלבן הוא 7½.'); } focus(G, R); } },
    { id: 'jettyLook', a: -27.2, b: -16.2, y: JETTY.y + 0.6, r: 1.2, dy: 1.4, text: 'להסתכל על הרציף', when: (G) => G.solved('gate') && !G.solved('water'), run: (G) => G.say('רציף עץ שנגמר באוויר, שבעה מטרים מעל הרצפה. מישהו בנה אותו למים גבוהים יותר.', 'יוסף') },
    { id: 'raft', a: -27.2, b: -22.3, y: JETTY.y, r: 1.7, text: 'לשוט אל הדלת', when: (G) => G.solved('water'), run: (G) => ride(G, R, 1) },
    { id: 'raftBack', a: 2.9, b: -24.2, y: W0, r: 1.1, text: 'לשוט חזרה', when: (G) => G.solved('water'), run: (G) => ride(G, R, 0) },
    { id: 'landSeal', a: 3, b: -26.0, y: W0, r: 1.1, pri: 0.6, text: 'לקחת את החותם מהמדף', when: (G) => G.solved('water') && !G.S.seen.landSeal && !G.has('seal' + BUCKET), run(G) { G.S.seen.landSeal = 1; giveSeal(G, BUCKET, 'חותם נחושת: דלי.'); } },
    { id: 'poolDoor', a: 3.2, b: -25.2, y: W0, r: 1.0, pri: 0.2, text: 'להיכנס בפתח', when: (G) => G.solved('water'), run: () => R.pass(PASS.poolIn) },
    { id: 'poolDoorBack', a: 6.9, b: -25, y: W0, r: 1.2, text: 'לחזור אל הבור', when: (G) => G.solved('water'), run: () => R.pass(PASS.poolOut) },
  ];
}
function focus(G, R) {
  const s = st(G); let busy = false; const low = () => G.S.mode === 'hard' && `הקו: ${num(TARGET)}`;
  G.openFocus({ title: 'שלושת הברזים', puzzle: 'water', cam: { a: -29.2, b: -14.2, y: F + 12.8, fov: 66 }, look: { a: -9, b: -26, y: F + 3.4 }, status: () => `${busy ? 'המים זזים… ' : ''}בבור ${num(s.main)} · בבריכה הצדדית ${num(s.side)} מתוך 12${low() ? ' · ' + low() : ''}`,
    buttons: () => VALVES.map((v) => ({ id: v.act, label: `${v.name}: ${v.text}`, off: busy })),
    async press(id) {
      if (busy || G.solved('water')) return; const n = valve(s, id); busy = true; s.main = n.main; s.side = n.side; G.save(); G.sfx('valve'); R.D.flood.set(s.main); await G.sleep(Math.min(5200, 500 + Math.abs(G.h.level - s.main) * 620)); if (G.dead) return; await R.settle(); busy = false; if (G.dead) return;
      if (n.over) G.say('הבור עבר את 9, והמים גלשו החוצה עד 9.'); if (s.main === TARGET) G.solve('water'); G.hud();
    } });
}
async function ride(G, R, to) {
  const s = st(G), h = G.h; if (h.ride) return; const seen = G.S.seen.ride, dur = R.quick ? 0.4 : seen ? 5 : 13, from = to ? 0 : 1; h.raftA = from ? RAFT.a1 : RAFT.a0;
  await R.cine('raft', async (play) => { R.D.lane.set(true); h.ride = { t: 0, dur, from: from ? RAFT.a1 : RAFT.a0, to: to ? RAFT.a1 : RAFT.a0, dir: to ? 1 : -1 }; const d = h.ride.dir; G.sfx('splash');
    play((t) => { const a = h.raftA, k = Math.min(1, t / 2.5); return { a: a - d * (4.6 + k * 1.2), b: RAFT.b + 1.5, y: JETTY.y + 2.5 + k * 0.5, fov: 60, l: { a: a + d * 5, b: RAFT.b - 0.4, y: JETTY.y + 0.9 } }; }); const t0 = performance.now(); while (h.ride && !G.dead && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 40)); if (G.dead) return; R.D.lane.set(false); s.raft = to; R.put(to ? { a: 2.9, b: -24.6, y: W0, d: [1, -0.1] } : { a: -27.2, b: -22, y: JETTY.y, d: [0, 1] }); });
  if (G.dead) return; G.S.seen.ride = 1; G.save(); if (to && !G.S.seen.land) { G.S.seen.land = 1; R.line('fort.land.1'); }
}

export function build(R, K) {
  const G = R.G, h = G.h, o = K.out(0.3), W = PAL, J = JETTY, jl = J.b1 - J.b0; st(G); h.level = 0; h.raftA = RAFT.a0;
  // לוח הברזים על קיר המנהרה
  { const y = PANEL.y + 1.5; h.panel = K.board(PANEL.a, y, C.stair.b + C.stair.w - 0.07, [0, -1], 2.3, 1.3, 640, (g, w, q) => { slab(g, w, q); text(g, 'הבור · הבריכה הצדדית', w / 2, 38, 34); VALVES.forEach((v, i) => { const x = w - 120 - i * 200; g.fillStyle = 'rgba(70,40,15,.25)'; g.beginPath(); g.arc(x, 160, 68, 0, 7); g.fill(); sig(g, v.s, x, 160, 74); text(g, ['למלא', 'לחבר', 'לרוקן'][i], x, 262, 38); }); text(g, '12 בצד · מעל 9 גולש', w / 2, q - 40, 32, '#8a2a18'); }); h.valves = VALVES.map((v, i) => { const m = K.mv(PANEL.a - 0.72 + i * 0.72, y + 0.09, C.stair.b + C.stair.w - 0.12, [0, -1], (p) => { for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.283, u = ((k + 1) / 10) * 6.283; p.rod([Math.cos(t) * 0.26, Math.sin(t) * 0.26, -0.06], [Math.cos(u) * 0.26, Math.sin(u) * 0.26, -0.06], 0.03, W.bronzeL); } for (const t of [0.5, 2.6, 4.7]) p.rod([0, 0, -0.04], [Math.cos(t) * 0.25, Math.sin(t) * 0.25, -0.06], 0.02, W.bronze); }, 0.5); m.rotation.order = 'YXZ'; return m; }); }
  // מדרגת העץ שמעל המעקה, הרציף והמנורות
  const top = stairY(-27.2), am = (J.a0 + J.a1) / 2; o.at2(am, SB, 0, [0, -1]); const bx = (b, y, d, hh, c = W.wood) => o.box(0, y - hh, SB - b, 1.6, hh, d, c); bx(SB + 0.5, top + 0.52, 0.5, 0.08); bx(SB - 0.02, top + 1.05, 0.56, 0.08); bx(SB - 0.6, top + 0.6, 0.6, 0.08); for (const x of [-0.74, 0.74]) { for (const [b, y] of [[SB + 0.5, top + 0.5], [SB - 0.02, top + 1], [SB - 0.6, top + 0.56]]) o.box(x, y - 0.9, SB - b, 0.08, 0.9, 0.08, W.woodD); }
  for (let i = 0; i < 16; i++) bx(J.b0 + (i + 0.5) * (jl / 16), J.y, jl / 16 - 0.03, 0.08, i % 3 ? W.wood : '#7c5431'); for (const x of [-0.72, 0.72]) { o.box(x, J.y - 0.26, SB - (J.b0 + J.b1) / 2, 0.12, 0.18, jl, W.woodD); for (const k of [0.08, 0.5, 0.92]) { const b = J.b0 + jl * k; o.box(x, F, SB - b, 0.16, J.y - F, 0.16, W.woodD); o.box(x, J.y, SB - b, 0.07, 1.05, 0.07, W.woodD); } o.box(x, J.y + 1.0, SB - (J.b0 + J.b1) / 2, 0.06, 0.06, jl, W.rope); }
  o.lantern(0.74, J.y + 1.1, SB - J.b0 - 0.6); o.box(0, J.y + 0.98, SB - J.b0, 1.5, 0.05, 0.05, W.rope); K.halo([[am - 0.7, J.y + 1.3, J.b0 + 0.6, 4], [3.2, W0 + 2.9, -23.2, 3.4], [3.2, W0 + 2.9, -26.8, 3.4], [PANEL.a, PANEL.y + 2.55, -12.9, 2.6]]); o.at2(PANEL.a, -12.6, PANEL.y + 2.35, [0, -1]).lantern(0, 0, -0.1);
  // המדף והפתח שבאמצע הקיר
  { const L = LEDGE; o.at2(3.4, -25, W0, [-1, 0]); o.box(0, -0.16, -0.05, 3.5, 0.16, 2.1, W.wood); for (const x of [-1.6, 1.6]) { o.rod([x, -1.5, 0.7], [x, -0.14, -0.9], 0.07, W.woodD); o.box(x, 0, -0.95, 0.08, 1.05, 0.08, W.woodD); o.lantern(x * 1.12, 2.6, 0.1); } o.box(0, 0, 0.18, 1.7, 2.55, 0.05, ['#040302', 0]); for (const s of [-1, 1]) o.box(s * 1.02, 0, 0.12, 0.42, 2.7, 0.5, W.stoneL); o.box(0, 2.55, 0.12, 2.6, 0.45, 0.56, W.stoneL); o.box(1.35, 0.95, 0.15, 0.6, 0.07, 0.4, W.woodD); h.landSeal = K.mv(3.25, W0 + 1.03, -26.35, [-1, 0], (p) => p.cyl(0, 0, 0, 0.17, 0.17, 0.05, W.bronzeL, 14), 0.8); void L; { const b = K.board(3.12, W0 + 2.78, -25, [-1, 0], 0.9, 0.42, 180, (g, w, q) => sig(g, 0, w / 2, q / 2, q * 0.95), { clear: true }); void b; } }
  // הסרגל והקו
  K.board(-14.2, levelY(5), C.b0 + 0.72, [0, 1], 1.1, 10.6, 128, (g, w, q) => { g.fillStyle = 'rgba(60,36,16,.55)'; g.fillRect(w * 0.44, 0, 8, q); for (let i = 0; i <= 10; i++) { const y = q / 2 - ((i - 5) * 0.925 * q) / 10.6; g.fillStyle = '#f6ecd2'; g.fillRect(w * 0.44 - 20, y - 3, 48, 6); text(g, String(i), w * 0.84, y, 44, '#f6ecd2'); } }, { clear: true });
  K.board(-17.6, levelY(TARGET) + 0.02, C.b0 + 0.74, [0, 1], 3.4, 0.62, 420, (g, w, q) => { g.fillStyle = '#fffaf0'; g.fillRect(0, q * 0.86, w, q * 0.14); text(g, 'הקו העתיק · 7½', w / 2, q * 0.42, 46, '#fffaf0'); }, { clear: true });
  // הרפסודה, המים ואלומות הירח
  h.raft = K.mv(-24.2, F + 0.5, RAFT.b, [1, 0], (p) => { for (let i = 0; i < 8; i++) p.rod([-1.1 + i * 0.315, 0.08, -1.7], [-1.1 + i * 0.315, 0.08, 1.7], 0.14, i % 2 ? '#8a6038' : '#7a5230'); for (const z of [-1.3, 0, 1.3]) p.box(0, 0.2, z, 2.6, 0.09, 0.2, W.woodD); p.box(-1.1, 0.2, 1.5, 0.08, 1.5, 0.08, W.woodD).lantern(-1.1, 1.7, 1.5); p.rod([1.15, 0.3, 1.2], [1.3, 2.1, 0.5], 0.03, W.woodD); }, 0.42); h.raftHalo = K.halo([[0, 0, 0, 3.4]]); { const p = h.raftHalo.children[0]; p.position.set(-1.1, 1.8, 1.5); h.raftHalo.removeFromParent(); h.raft.add(h.raftHalo); }
  h.rope = K.mv(J.a1 + 0.1, J.y + 0.9, RAFT.b + 1.15, [1, 0], (p) => p.rod([0, 0, 0], [0, 0, -(LEDGE.a0 - J.a1)], 0.014, W.rope), 0.12);
  h.water = K.sheet([[C.a0 - 0.6, 0, C.b0 - 0.8], [C.a0 - 0.6, 0, C.b1 + 0.8], [C.a1 + 0.8, 0, C.b1 + 0.8], [C.a1 + 0.8, 0, C.b0 - 0.8]], { op: 0.8, order: 2, pool: true, uv: 11 });
  h.shine = K.sheet([[C.a0 - 0.6, 0.02, C.b0 - 0.8], [C.a0 - 0.6, 0.02, C.b1 + 0.8], [C.a1 + 0.8, 0.02, C.b1 + 0.8], [C.a1 + 0.8, 0.02, C.b0 - 0.8]], { op: 0.22, order: 3, pool: true, uv: 6.3, add: true });
  // השתקפות הפנסים: כל פנס גם מתחת לפני המים, מתוח לגובה
  h.refl = [[am - 0.7, J.y + 1.3, J.b0 + 0.6], [3.2, W0 + 2.9, -23.2], [3.2, W0 + 2.9, -26.8]].map(([a, y, b]) => { const g = K.halo([[a, 0, b, 1]]); g.userData.y = y; g.children[0].scale.set(1.5, 5.5, 1); g.children[0].renderOrder = 4; return g; });
  for (const [a, b] of C.shafts) K.beam(a, Y - 1, b, F + 0.6, 1.15, 2.6, 0.32); h.moons = C.shafts.map(([a, b]) => { const g = K.halo([[a, 0, b, 5]]); g.children[0].material.color.set('#9ec4ff'); g.children[0].scale.set(4.2, 1.2, 1); return g; });
  o.done('pool'); let ding = 0;
  R.settle = async () => { const t0 = performance.now(); while (!G.dead && Math.abs(h.level - st(G).main) > 0.02 && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 30)); };
  const setRaft = () => { const y = levelY(h.level); K.place(h.raft, h.level > 7 ? h.raftA : -24.2, y + 0.02 + Math.sin(ding * 1.1) * 0.03, RAFT.b); h.raft.rotation.z = Math.sin(ding * 0.8) * 0.012; };
  return {
    sync() { const s = st(G); h.valves.forEach((m) => { m.visible = !!s.set; }); h.landSeal.visible = !G.S.seen.landSeal && !G.has('seal' + BUCKET); R.D.flood.set(s.main); h.rope.visible = !!G.solved('water'); },
    snap() { const s = st(G); h.level = s.main; h.raftA = s.raft ? RAFT.a1 : RAFT.a0; },
    step(_, dt) {
      ding += dt; const s = st(G), k = toward(h.level, s.main, dt * (R.quick ? 60 : 1.75)); if (k !== h.level) h.valves.forEach((m, i) => { m.rotation.z += dt * (i + 1); }); h.level = k; h.water.position.y = levelY(h.level); h.water.visible = h.shine.visible = h.level > 0.12; h.shine.position.y = h.water.position.y; h.refl.forEach((g) => { g.visible = h.level > 6; g.children[0].position.y = 2 * h.water.position.y - g.userData.y; });  h.moons.forEach((m) => { m.children[0].position.y = levelY(h.level) + 0.3; });
      if (h.ride) { const q = h.ride; q.t += dt; const u = Math.min(1, q.t / q.dur), e = u * u * (3 - 2 * u); h.raftA = q.from + (q.to - q.from) * e; R.put({ a: h.raftA - q.dir * 0.2, b: RAFT.b + 0.2, y: JETTY.y, d: [q.dir, 0] }); if (u >= 1) h.ride = null; } setRaft();
    },
  };
}
void OVER;

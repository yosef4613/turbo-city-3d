// השלבים של צילומי הבית החי. כל שלב: [שם, פונקציה (T, arg) שרצה בדף, arg]
const home = (T, o) => {
  const H = T.api('home'); if (H.inside()) H.exit(); H.setLevels(o.e || o.l, o.l); T.step(2); if (o.day != null) T.setTime(o.tod, o.day, true); else if (o.tod != null) T.setTime(o.tod, 2);
  if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(120); }
  const f = H.info(); T.api('player').teleport(f.door.x, f.door.z, 0); T.step(20); H.enter(); T.step(3);
  if (o.at) { const a = H.interior().actions.filter((q) => q.k === o.at || q.act === o.at)[o.i || 0]; H.walkTo(a.x, a.z, (o.deg || 0) * Math.PI / 180, a.f); H.viewSettle(1.5); T.step(3); H.viewSettle(0.3); }
  return H.life();
};
// צעדים עם פריימים (הנפשה): עד שהתנאי מתקיים, או sec שניות
const run = `const run = (T, sec, until, tap) => { const H = T.api('home'); for (let i = 0; i < sec * 20; i++) { if (tap && i % 14 === 7) T.input.tap('action'); T.engine.loop.step(3, false); if (H.inside()) H.viewSettle(0.05); if (until && until(H.life())) return i / 20; } return -1; };`;
const S = (fn) => fn.toString().replace('=> {', `=> { const home = ${home.toString()}; ${run}`);
export const SHOTS = [
  ['k1_stove', S((T, o) => { return home(T, o); }), { l: 1, at: 'cook' }],
  ['k2_menu', S((T, o) => { T.input.tap('action'); T.step(4); return T.api('home').life().menu; })],
  ['k3_chop', S((T, o) => { home(T, { l: 1, at: 'cook' }); T.api('home').cook('pasta'); run(T, 6, (i) => (T.i3 = (T.i3 || 0) + 1) > 62, true); return T.api('home').life(); })],
  ['k4_stir', S((T, o) => { const t = run(T, 7, () => 0, false); return [t, T.api('home').life()]; })],
  ['k5_carry', S((T, o) => { const t = run(T, 12, (i) => i.holding && !i.busy); T.api('home').viewSettle(1); return [t, T.api('home').life()]; })],
  ['k6_eat', S((T, o) => { const H = T.api('home'), a = H.interior().actions.find((q) => q.act === 'eat'); H.walkTo(a.x, a.z, 0, a.f); T.step(3); T.input.tap('action'); run(T, 4.2); return H.life(); })],
  ['k7_ate', S((T, o) => { const t = run(T, 30, (i) => !i.busy); return [t, T.api('home').life().pantry.fed]; })],
  ['k8_fridge', S((T, o) => { home(T, { l: 4, at: 'fridge' }); const P = T.api('home').pantry(); for (const k of ['chicken', 'fish', 'fruit', 'cheese', 'rice', 'pasta']) P.add(k, 3); P.store('chicken', 1); P.bought('רוגלך — מגש'); T.input.tap('action'); run(T, 1.6); return T.api('home').life(); })],
  ['k9_fire4', S((T, o) => { home(T, { l: 4, at: 'cook' }); T.api('home').pantry().add('chicken', 3); T.api('home').pantry().add('rice', 3); T.api('home').cook('chicken'); run(T, 13); return T.api('home').life(); })],
  ['t1_week', S((T, o) => { return home(T, o); }), { l: 4, at: 'eat', deg: 0 }],
  ['t2_lit', S((T, o) => { return home(T, o); }), { l: 4, at: 'eat', deg: 0, day: 6, tod: 17.4 }],
  ['t3_lit8', S((T, o) => { return home(T, o); }), { l: 8, at: 'eat', deg: 40, day: 6, tod: 17.4 }],
  ['c1_candles', S((T, o) => { home(T, o); const H = T.api('home'), s = H.interior().actions.find((q) => q.act === 'eat'), i = H.info(); const c = H.lifeSpot('table'); T.api('render').setCameraOverride({ x: c.x - 0.9, y: c.y + 0.65, z: c.z + 1.0, lx: c.x, ly: c.y + 0.1, lz: c.z, fov: 45 }); T.engine.loop.step(20, false); T.render(); T.api('player').cameraCut({ x: c.x - 0.9, y: c.y + 0.65, z: c.z + 1.0, lx: c.x, ly: c.y + 0.1, lz: c.z, fov: 45, duration: 60, hard: true }); H.viewSettle(0.2); return 1; }), { l: 4, at: 'eat', deg: 0, day: 6, tod: 17.4 }],
  ['t4_living', S((T, o) => { return home(T, o); }), { l: 4, at: 'sit', deg: 200 }],
  ['t5_livingF', S((T, o) => { return home(T, o); }), { l: 4, at: 'sit', deg: 200, day: 6, tod: 12 }],
  ['g1_knock', S((T, o) => { const M = T.api('missions'), D = o.done; M.isDone = (id) => D.includes(id); home(T, o); const H = T.api('home'), G = H.guests(); const a = G.invite(o.who); run(T, 1); return [a, H.life().guests, G.friends()]; }), { l: 4, who: ['zeev', 'yoni'], done: ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'h1'] }],
  ['g2_come', S((T, o) => { const H = T.api('home'); T.input.tap('action'); run(T, 1.7); return H.life().guests; })],
  ['g3_seated', S((T, o) => { const H = T.api('home'); const t = run(T, 16, (i) => i.guests.ph === 'sit'); const p = H.lifeSpot('rug'); H.walkTo(p.x, p.z, Math.PI, 0); run(T, 0.5); H.viewSettle(1); return [t, H.life().guests]; })],
  ['g4_talk', S((T, o) => { const H = T.api('home'), G = H.guests(); T.input.tap('action'); const t = run(T, 9, (i) => 0); return [t, H.life()]; })],
  ['g5_serve', S((T, o) => { const H = T.api('home'); run(T, 40, (i) => !i.busy, true); H.pantry().add('chicken', 2); H.cook('family'); run(T, 30, (i) => !i.busy, true); const p = H.lifeSpot('rug'); H.walkTo(p.x, p.z, Math.PI, 0); T.engine.loop.step(4, false); const h = H.life().holding; T.input.tap('action'); run(T, 1.6); H.viewSettle(1); return [h, H.life().guests]; })],
  ['g6_l1', S((T, o) => { home(T, o); const H = T.api('home'), G = H.guests(); G.invite('zeev'); run(T, 0.4); G.openUp(); const t = run(T, 14, (i) => i.guests.ph === 'sit'); const p = H.lifeSpot('rug'); H.walkTo(p.x, p.z, Math.PI, 0); T.engine.loop.step(6, false); T.input.tap('action'); run(T, 6); return [t, H.life().guests]; }), { l: 1 }],
  ['d1_menu', S((T, o) => { home(T, o); const H = T.api('home'); H.lifeMenu(); run(T, 0.4); return H.life().menu; }), { l: 4 }],
  ['d2_fab', S((T, o) => { const H = T.api('home'); H.setDeco({ fab: '#7a2a35', wall: '#c3cba4', rug: '#34496b', acc: '#e0b03a' }); run(T, 0.3); return H.life().deco; })],
  ['d3_plan', S((T, o) => { const H = T.api('home'); H.setDeco({ fab: '#2f8288', wall: '#f0cdb0', plan: 2, unit: 'books', floor: '#7d5233' }); run(T, 0.3); return H.life().deco; })],
  ['d4_l1', S((T, o) => { home(T, o); const H = T.api('home'); H.setDeco({ plan: 1, unit: 'vitrine' }); H.lifeMenu(); run(T, 0.4); H.setDeco(null); return 1; }), { l: 1 }],
  ['y1_plot', S((T, o) => { const H = T.api('home'); if (H.inside()) H.exit(); H.setLevels(o.l, 1); T.setTime(o.tod || 10.5, o.day || 13, true); T.engine.loop.step(4, false); if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.step(120); } const f = H.info(); T.api('player').teleport(f.door.x, f.door.z, 0); T.step(70); T.goYard = (k) => { const t = H.life().yard.targets.filter((q) => q.kind === k && q.label)[0]; if (!t) return null; T.api('player').teleport(t.x + 0.1, t.z + t.hd + 0.75, 0); T.api('player').view(0.35, -0.25); T.step(10); return t.label; }; const a = T.goYard('water'); T.api('render').snap && T.api('render').snap(); T.step(30); return [a, H.life().yard]; }), { l: 1 }],
  ['y2_water', S((T, o) => { T.input.tap('action'); T.step(20); T.step(40); T.step(50); T.step(10); return T.api('home').life().yard.busy; })],
  ['y3_bloom', S((T, o) => { T.step(150); T.step(10); return T.api('home').life().yard.wet; })],
  ['y4_tree', S((T, o) => { const a = T.goYard('pick'); T.step(30); return [a, T.api('home').life().yard.key]; })],
  ['y5_pick', S((T, o) => { T.input.tap('action'); T.step(20); T.step(90); return T.api('home').life().yard.busy; })],
  ['y6_pool', S((T, o) => { T.step(200); const H = T.api('home'); H.setLevels(5, 5); T.engine.loop.step(4, false); T.step(10); const a = T.goYard('swim'); T.step(30); return [a, H.pantry().count('fruit'), H.info().aqua]; })],
  ['y7_swim', S((T, o) => { T.input.tap('action'); const Y = T.api('home').life; for (let i = 0; i < 25; i++) T.step(12); return [T.api('home').life().yard.busy, T.api('player').puppetPos()]; })],
  ['y7b_side', S((T, o) => { T.input.hold('up'); for (let i = 0; i < 14; i++) T.step(12); T.input.release('up'); const q = T.api('player').puppetPos(), h = q.heading + 1.2; const s = T.api('render').setCameraOverride; T.api('render').setCameraOverride = () => {}; s({ x: q.x + Math.sin(h) * 2.6, y: q.y + 2.0, z: q.z - Math.cos(h) * 2.6, lx: q.x, ly: q.y + 1, lz: q.z, fov: 50 }); T.step(2); T.render(); setTimeout(() => { T.api('render').setCameraOverride = s; }, 1500); return q; })],
  ['y8_out', S((T, o) => { T.input.tap('action'); for (let i = 0; i < 9; i++) T.step(60); return [T.api('home').life().yard.busy, T.api('player').controlEnabled(), T.api('player').puppetOn()]; })],
  ['n1_night', S((T, o) => { home(T, o); const H = T.api('home'); H.pantry().add('chicken', 3); H.pantry().add('rice', 3); H.cook('chicken'); run(T, 11); return H.life().busy; }), { l: 2, at: 'cook', tod: 21, day: 2 }],
  ['n2_guests8', S((T, o) => { home(T, o); const H = T.api('home'), G = H.guests(); G.invite(['shmuel', 'menashe']); run(T, 0.4); G.openUp(); const t = run(T, 25, (i) => i.guests.ph === 'sit'); const p = H.lifeSpot('sofa'); H.walkTo(p.x, p.z, 0, 0); T.engine.loop.step(6, false); T.input.tap('action'); run(T, 6); return [t, H.life().guests, H.life().busy]; }), { l: 8, tod: 20.5, day: 2 }],
  ['n3_candles', S((T, o) => { home(T, o); const H = T.api('home'), c = H.lifeSpot('table'); T.api('player').cameraCut({ x: c.x - 1.1, y: c.y + 0.6, z: c.z + 1.3, lx: c.x, ly: c.y + 0.12, lz: c.z, fov: 48, duration: 60, hard: true }); H.viewSettle(0.4); return 1; }), { l: 6, at: 'eat', deg: 0, day: 6, tod: 17.8 }],
  ['n4_swim', S((T, o) => { const H = T.api('home'); if (H.inside()) H.exit(); T.api('player').cameraCut(null); H.setLevels(7, 7); T.setTime(15, 2); T.engine.loop.step(6, false); const t = H.life().yard.targets.find((q) => q.kind === 'swim'); T.api('player').teleport(t.x, t.z + t.hd + 0.7, 0); T.step(20); T.input.tap('action'); for (let i = 0; i < 40; i++) T.engine.loop.step(12, false); for (let i = 0; i < 12; i++) T.step(4); return H.life().yard.busy; })],
  ['x1_small', S((T, o) => { return home(T, o); }), { e: 1, l: 6, at: 'eat', deg: 60 }],
  ['x2_small_eat', S((T, o) => { const H = T.api('home'); H.pantry().store('omelet', 1); T.input.tap('action'); T.engine.loop.step(3, false); const L = H.life(); T.emit('ui:choice', { id: L.menuId, choice: 0 }); T.api('ui').closeChoice(L.menuId); run(T, 3); return H.life().busy; })],
];

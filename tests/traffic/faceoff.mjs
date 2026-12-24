// השחקן עומד באלכסון בפינת צומת מול רכב תנועה (Node, כדקה): הנהג נצמד ימינה ועובר, ולא עומד לנצח.
// לפני התיקון (r4, הביקורת): עד 128 שנ' עמידה. node tests/traffic/faceoff.mjs
const { createSim } = await import('../qa/world/traffic_node.mjs');
let pass = 0, N = 0;
for (const seed of [5, 7, 9]) for (const [x, z, h] of [[2011.5, 1773, 2.5], [2011, 1772, 2.2], [2011.8, 1774, 2.8]]) {
  const s = await createSim({ seed }); const vid = s.V.spawn('sedan', { x, z, heading: h }, { driver: 'player' }); s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z;
  let t0 = {}, worst = 0;
  for (let i = 0; i < 60 * 150; i++) { s.step(1); const v = s.cars.get(vid); v.speed = 0; v.x = x; v.z = z; v.heading = h;
    if (i % 30 === 0) for (const c of s.cars.values()) if (c.id !== vid && Math.hypot(c.x - 2014.1, c.z - 1778.7) < 3) { if (Math.abs(c.speed) < 0.3) { t0[c.id] = (t0[c.id] || 0) + 0.5; worst = Math.max(worst, t0[c.id]); } else t0[c.id] = 0; } }
  N++; if (worst <= 25) pass++; console.log(seed, x, z, 'עמידה הכי ארוכה', worst);
}
console.log(pass + '/' + N + ' (עד 25 שנ\')'); process.exit(pass === N ? 0 : 1);

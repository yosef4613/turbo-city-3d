// השחקן עומד באמצע סמטה צרה, חזית מול רכב תנועה (Node, מכונה 91): הנהג ממול מפנה — נצמד ועובר, או נסוג — ולא עומד לנצח.
// pc2 נתקע כך 45 שנ' ב-(1440,2074), ליד המוסך: הנהג חיכה לפני הצומת ל"מקום ביציאה" שהשחקן עמד בו. לפני התיקון — עד 126 שנ'. node tests/traffic/alley_face.mjs [--v]
const { createSim } = await import('../qa/world/traffic_node.mjs');
const V = process.argv.includes('--v'), LIM = 45, SPOTS = [[1445.1, 2063], [1442.5, 2076], [1455, 2084.3], [1465, 2085.9], [1430, 2079.8], [1482, 2071], [1467, 2114], [1470.7, 2101], [1471, 2047.9], [1430, 2039], [1475.5, 2157], [1449, 2174]];
let pass = 0, N = 0; const all = [];
for (const seed of [5, 7]) for (const [x0, z0] of SPOTS) for (const dir of [0, 1]) {
  const s = await createSim({ seed });
  // על קו האמצע של הסמטה, לאורכה; dir — לאיזה כיוון
  let h = 0, x = 0, z = 0, b = 1e9;
  for (const e of s.world.roads.edges) for (let i = 0; i + 1 < e.pts.length; i++) {
    const A = e.pts[i], B = e.pts[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((x0 - A[0]) * dx + (z0 - A[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(A[0] + dx * t - x0, A[1] + dz * t - z0);
    if (d < b) { b = d; x = A[0] + dx * t; z = A[1] + dz * t; h = Math.atan2(dx, -dz) + (dir ? Math.PI : 0); }
  }
  const vid = s.V.spawn('sedan', { x, z, heading: h }, { driver: 'player' }); s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z;
  const t0 = {}; let worst = 0, who = null, seen = 0;
  for (let i = 0; i < 60 * 150; i++) {
    s.step(1); const v = s.cars.get(vid); v.speed = 0; v.x = x; v.z = z; v.heading = h;
    if (i % 30 === 0) for (const c of s.cars.values()) if (c.id !== vid && Math.hypot(c.x - x, c.z - z) < 14) { if (!(c.id in t0)) { t0[c.id] = 0; seen++; } if (Math.abs(c.speed) < 0.3) { t0[c.id] += 0.5; if (t0[c.id] > worst) { worst = t0[c.id]; who = c.id; } } }
  }
  N++; if (worst <= LIM) pass++; all.push(worst); console.log(`${worst <= LIM ? '✓' : '✗'} זרע ${seed} (${x0},${z0}) כיוון ${dir}: עברו לידי ${seen}, העמידה הארוכה ${worst} שנ'` + (V && who ? ' · ' + JSON.stringify(s.dbg().agent(who)) : ''));
}
all.sort((a, b) => a - b); console.log(`${pass}/${N} עד ${LIM} שנ' · חציון ${all[all.length >> 1]} · הארוך ${all.at(-1)}`);
process.exit(pass === N ? 0 : 1);

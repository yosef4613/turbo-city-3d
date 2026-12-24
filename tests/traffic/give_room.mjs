// השחקן נעצר אף מול אף מול רכב תנועה בצומת של דרך הגבעה ורחוב העננים (הבוט של m12 נתקע שם): הנהג נסוג ומשאיר מקום.
// Node, בלי דפדפן: node tests/traffic/give_room.mjs
const { createSim } = await import('../qa/world/traffic_node.mjs');
let pass = 0, n = 0;
for (const seed of [3, 5, 7]) {
  const x = 3324, z = 857, h = 1.57, s = await createSim({ seed }), vid = s.V.spawn('sedan', { x, z, heading: h }, { driver: 'player' }), rec = {};
  s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z;
  for (let i = 0; i < 60 * 90; i++) {
    s.step(1);
    const v = s.cars.get(vid); v.speed = 0; v.x = x; v.z = z; v.heading = h;
    for (const c of s.cars.values()) { const d = Math.hypot(c.x - x, c.z - z); if (c.id === vid || d > 13) continue; const r = rec[c.id] = rec[c.id] || { back: 0, far: 0 }; if (c.speed < -0.3) r.back++; if (r.back) r.far = Math.max(r.far, d); }
  }
  const far = Math.max(0, ...Object.values(rec).map((r) => r.far)); n++; if (far > 8.5) pass++;
  console.log(`${far > 8.5 ? '✓' : '✗'} זרע ${seed}: הנהג נסוג עד ${far.toFixed(1)} מ' מהשחקן`);
}
console.log(`${pass}/${n} עברו`); process.exit(pass === n ? 0 : 1);

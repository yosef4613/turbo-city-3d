// השחקן נעצר אף מול אף מול רכב תנועה בדרך הגבעה (הבוט של m12 נתקע שם): הנהג עובר לידו או נסוג ומשאיר מקום, ולא עומד לנצח.
// Node, בלי דפדפן: node tests/traffic/give_room.mjs
const { createSim } = await import('../qa/world/traffic_node.mjs');
let pass = 0, n = 0, backed = 0;
for (const seed of [3, 5, 7]) for (const [x, z, h, name] of [[3324, 857, 1.57, 'דרך הגבעה'], [3210.5, 828, 0.2, 'הצומת עם רחוב העננים']]) {
  const s = await createSim({ seed }), vid = s.V.spawn('sedan', { x, z, heading: h }, { driver: 'player' }), rec = {};
  s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z;
  for (let i = 0; i < 60 * 90; i++) {
    s.step(1);
    const v = s.cars.get(vid); v.speed = 0; v.x = x; v.z = z; v.heading = h;
    for (const c of s.cars.values()) { const d = Math.hypot(c.x - x, c.z - z); if (c.id === vid || d > 9) continue; const r = rec[c.id] = rec[c.id] || { back: 0, far: 0, stand: 0 }; if (c.speed < -0.3) r.back++; if (Math.abs(c.speed) < 0.3) r.stand += 1 / 60; if (r.back) r.far = Math.max(r.far, d); }
  }
  const L = Object.values(rec), stand = Math.max(0, ...L.map((r) => r.stand)), far = Math.max(0, ...L.map((r) => r.far)), good = L.length > 0 && stand < 75; // אותו סף כמו faceoff.mjs
  n++; if (good) pass++; if (far > 7.5) backed++;
  console.log(`${good ? '✓' : '✗'} זרע ${seed}, ${name}: העמידה הארוכה ביותר ליד השחקן ${stand.toFixed(0)} שנ'${far ? `, נסיגה עד ${far.toFixed(1)} מ'` : ''}`);
}
n++; if (backed) pass++; console.log(`${backed ? '✓' : '✗'} נהג שאין לו מקום לעבור נסוג`);
console.log(`${pass}/${n} עברו`); process.exit(pass === n ? 0 : 1);

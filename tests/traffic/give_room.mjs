// השחקן נעצר וחוסם נתיב בדרך הגבעה — אף מול אף, ובפתח הצומת עם רחוב העננים (הבוט של m12 נתקע שם): הנהג צופר, נסוג מעט ועוקף,
// בלי לשפשף את השחקן ובלי לסגת לתוך רכב אחר. Node, בלי דפדפן: node tests/traffic/give_room.mjs [זרעים]
const { createSim } = await import('../qa/world/traffic_node.mjs');
const SEEDS = (process.argv[2] || '3,5,7,9').split(',').map(Number), LIMIT = 25;
const gapOf = (a, b) => { // המרווח בין שני מלבנים
  const s1 = Math.sin(a.h), c1 = Math.cos(a.h), s2 = Math.sin(b.h), c2 = Math.cos(b.h), dx = b.x - a.x, dz = b.z - a.z, C = Math.abs(s1 * s2 + c1 * c2), S = Math.abs(s1 * c2 - c1 * s2);
  return Math.max(Math.abs(dx * s1 - dz * c1) - a.l / 2 - (C * b.l + S * b.w) / 2, Math.abs(dx * c1 + dz * s1) - a.w / 2 - (S * b.l + C * b.w) / 2, Math.abs(dx * s2 - dz * c2) - b.l / 2 - (C * a.l + S * a.w) / 2, Math.abs(dx * c2 + dz * s2) - b.w / 2 - (S * a.l + C * a.w) / 2);
};
const box = (c) => ({ x: c.x, z: c.z, h: c.heading, l: c.sp.len, w: c.sp.w });
let pass = 0, n = 0, backs = 0, passes = 0;
const ok = (name, c, info) => { n++; if (c) pass++; console.log(`${c ? '✓' : '✗'} ${name} — ${info}`); };
let touch = 9, rear = 9;
for (const seed of SEEDS) for (const [x, z, h, name] of [[3324, 857, 1.57, 'אף מול אף בדרך הגבעה'], [3210.5, 828, 0.2, 'בפתח הצומת עם רחוב העננים']]) {
  const s = await createSim({ seed }), vid = s.V.spawn('sedan', { x, z, heading: h }, { driver: 'player' }), T = {}; let worst = 0;
  s.pl.mode = 'drive'; s.pl.vid = vid; s.pl.x = x; s.pl.z = z;
  for (let i = 0; i < 60 * 90; i++) {
    s.step(1);
    const me = s.cars.get(vid); me.speed = 0; me.x = x; me.z = z; me.heading = h;
    if (i % 3) continue;
    for (const c of s.cars.values()) {
      if (c.id === vid) continue;
      const d = Math.hypot(c.x - x, c.z - z); if (d > 11) continue;
      touch = Math.min(touch, gapOf(box(me), box(c)));
      if (Math.abs(c.speed) < 0.3) { T[c.id] = (T[c.id] || 0) + 0.05; worst = Math.max(worst, T[c.id]); } else T[c.id] = 0;
      if (c.speed < -0.3) { backs++; for (const o of s.cars.values()) if (o !== c && o !== me && Math.hypot(o.x - c.x, o.z - c.z) < 12) rear = Math.min(rear, gapOf(box(c), box(o))); }
    }
  }
  passes += s.dbg().stats().passes;
  ok(`זרע ${seed}, ${name}`, worst <= LIMIT, `העמידה הארוכה ביותר ליד השחקן ${worst.toFixed(0)} שנ' (עד ${LIMIT}), ${s.horns.length} צפירות`);
}
ok('אף נהג לא נגע בשחקן', touch > 0.1, `המרווח הקטן ביותר ${touch.toFixed(2)} מ'`);
ok('נסיגה לא נכנסת ברכב אחר', backs > 0 && rear > 0.3, `המרווח הקטן ביותר בנסיגה ${rear.toFixed(2)} מ'`);
ok('נהגים עוקפים את השחקן בפתח הצומת', passes > 0, `${passes} עקיפות`);
console.log(`${pass}/${n} עברו`); process.exit(pass === n ? 0 : 1);

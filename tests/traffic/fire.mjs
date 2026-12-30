// שריפה: 12 שריפות ב-6 אזורים, התנועה האמיתית ב-node (בלי דפדפן). בכל אחת: הכבאית הגיעה, האש נחלשה רק מהמים וכבתה, שלוש הידיעות יצאו, והכול נוקה.
//   node tests/traffic/fire.mjs [--area=0..5] [--v]      מה שרואים, החדשות, המפה והשמירה — tests/traffic/fire_game.mjs (דפדפן)
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1], V = process.argv.includes('--v');
const { createSim } = await import('../qa/world/traffic_node.mjs');
const AREAS = [['כיכר העיר', 1961, 1721], ['העיר העתיקה', 1335, 1832], ['הפרברים', 2700, 2500], ['המרינה', 1010, 1330], ['אי הדייגים', 480, 1900], ['הגבעות', 3150, 950]];
let pass = 0, n = 0; const ok = (name, c, i = '') => { n++; if (c) pass++; console.log(`${c ? '✓' : '✗'} ${name}${i !== '' ? ' — ' + i : ''}`); };
const only = arg('area'), times = [], ids = new Set();
for (let k = 0; k < AREAS.length; k++) {
  if (only != null && +only !== k) continue;
  const [name, x, z] = AREAS[k], s = await createSim({ seed: 3 + k, peds: false }), fire = s.traffic.api.fire(), ev = [];
  s.on('scene:event', (e) => { if (e.kind === 'fire') ev.push({ ...e, t: s.t }); });
  s.stand(x, z, k); s.step(60 * 20);
  const cars0 = s.cars.size;
  for (let f = 0; f < 2; f++) {
    ev.length = 0; s.pl.heading = k * 1.3 + f * 2.4; const began = fire.start(x, z, 40, 420);
    if (!began) { ok(`${name} ${f + 1}: השריפה התחילה`, false, JSON.stringify(fire.stat())); continue; }
    if (f) { const H = fire.state().halt; s.stand(H.x - H.tx * 27 + H.tz * 3.2, H.z - H.tz * 27 - H.tx * 3.2, 0); } // בשנייה — השחקן עומד על הכביש, ליד הדרך של הכבאית
    const id = fire.state().id, t0 = s.t; let last = null, cheat = 0, arrived = 0, out = 0, jumpSeen = 0, px = null, cold = 0;
    for (let i = 0; i < 60 * 230 && fire.state(); i++) {
      s.step(1); const q = fire.state(); if (!q) break;
      const h = q.heat.reduce((a, b) => a + b, 0); if (last && h < last.h - 0.02 && q.phase !== 'fight' && last.ph !== 'fight') cheat++; last = { h, ph: q.phase };
      if (!arrived && q.phase !== 'drive') arrived = s.t - t0; if (!out && q.state === 'out') out = s.t - t0;
      if (q.phase === 'cold') { cold = s.t - t0; s.stand(q.x + (q.x > 2000 ? -1100 : 1100), q.z, 0); } // הפיח נשאר עד שמתרחקים
      const c = q.truck && s.cars.get(q.truck); if (c) { if (px && Math.hypot(c.x - px[0], c.z - px[1]) > 6 && Math.hypot(c.x - s.pl.x, c.z - s.pl.z) < 60) jumpSeen++; px = [c.x, c.z]; }
      if (V && i % 600 === 0) console.log('   ', JSON.stringify({ t: Math.round(q.t), ph: q.phase, left: q.left, heat: q.heat, crew: q.crew, truck: c && [Math.round(c.x), Math.round(c.z), +c.speed.toFixed(1)], way: q.way, pl: [s.pl.x|0, s.pl.z|0] }));
    }
    const st = ev.map((e) => e.state).join(','); times.push(arrived);
    ok(`${name} ${f + 1}: הכבאית הגיעה, האש כבתה מהמים, והכול נוקה`, arrived > 0 && arrived < 100 && out > 0 && !cheat && !fire.state() && st === 'start,fighting,out' && !jumpSeen, `הגיעה אחרי ${arrived.toFixed(0)} שנ', כבתה אחרי ${out.toFixed(0)}${cheat ? `, נחלשה בלי מים ${cheat}` : ''} [${st}] ${ev[0] && ev[0].street}`);
    ok(`${name} ${f + 1}: הידיעה עם רחוב וסיבה, ולא אותו בניין פעמיים`, ev.length === 3 && ev[0].street && ev[2].cause && !ids.has(id), ev[2] && ev[2].cause); ids.add(id);
    s.stand(x, z, k); s.step(60 * 5);
  }
  const L = [...s.cars.values()].filter((c) => c.siren).length, held = fire.zone.on || fire.stat().held > 0;
  ok(`${name}: אחרי הכול — בלי צפירה, בלי רחוב סגור, ואין הצטברות רכבים`, !L && !held && s.cars.size < cars0 + 14, `${cars0} → ${s.cars.size}; ${JSON.stringify(fire.stat())}`);
}
if (times.length > 5) ok('רוב הכבאיות מגיעות תוך דקה', times.filter((t) => t > 0 && t <= 62).length >= times.length * 0.75, times.map((t) => t.toFixed(0)).join(' '));
console.log(`${pass}/${n} עברו`); process.exit(pass === n ? 0 : 1);

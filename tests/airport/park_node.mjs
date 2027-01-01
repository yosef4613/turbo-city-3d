#!/usr/bin/env node
// חניון המטוסים (189) בלי דפדפן: מי חונה, ומה קורה כש-ops לוקח ומחזיר. התנועה עצמה — tests/airport/live60.mjs (184). node tests/airport/park_node.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), { worldAt } = await import(path.join(ROOT, 'tools/bake_world.mjs')); process.chdir(ROOT);
const { airportLayout, PLANE_INFO } = await import('../../src/systems/traffic/airport/layout.js'), { createParking } = await import('../../src/systems/traffic/airport/parking.js');
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${i ? ' — ' + i : ''}`); };
const P = createParking({ layout: airportLayout(worldAt('data')) }), N = P.count(), pl = P.planes();
ok('40–44 מטוסים חונים, לפחות 10 סוגים ו-8 חברות', N >= 40 && N <= 44 && new Set(pl.map((p) => p.type)).size >= 10 && new Set(pl.map((p) => p.livery)).size >= 8, String(N));
ok('כל אחד בעמדה שמתאימה לו', pl.every((p) => p.stand.types.includes(p.type)));
const narrow = Object.keys(PLANE_INFO).filter((t) => PLANE_INFO[t].span < 50); let took = 0, gave = 0, wrong = '';
for (let i = 0; i < 400; i++) {
  const q = P.take(narrow); if (q) { took++; if (P.stands().find((s) => s.id === q.stand.id).plane) wrong = 'העמדה לא התפנתה'; }
  const taken = new Set(), t = q ? q.type : narrow[i % narrow.length], s = P.free(t, taken); if (s) { taken.add(s.id); const s2 = P.free(t, taken); if (s2 && s2.id === s.id) wrong = 'עמדה שמורה ניתנה שוב'; if (P.stands().find((o) => o.id === s.id).plane) wrong = 'עמדה תפוסה'; if (q) { P.give(s, t, q.livery); gave++; } } else if (q) wrong = 'אין מקום למי שיצא';
}
ok('400 יציאות וכניסות: אף עמדה לא כפולה, והמספר נשמר', !wrong && P.count() === N && took > 100 && took === gave, wrong || `${took} יצאו, ${gave} נכנסו`);
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר'); process.exit(bad ? 1 : 0);

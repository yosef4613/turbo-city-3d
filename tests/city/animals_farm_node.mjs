#!/usr/bin/env node
// דגמי החווה (src/systems/animals/farm.js), בלי דפדפן: כל חיה נבנית תקינה, והעדר זז, נשאר ברדיוס ומתרחק מהשחקן
import * as F from '../../src/systems/animals/farm.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
for (const k of ['hen', 'rooster', 'sheep', 'goat', 'horse', 'draft', 'farmDog']) {
  const g = F[k](), P = g.attributes.position.array; let y0 = 9, nan = 0; for (let i = 0; i < P.length; i++) { if (!Number.isFinite(P[i])) nan++; if (i % 3 === 1) y0 = Math.min(y0, P[i]); }
  ok(`${k}: נבנה, עומד על הקרקע`, !nan && Math.abs(y0) < 0.04 && g.userData.tris <= 3000, `${g.userData.tris} משולשים, תחתית ${y0.toFixed(3)}`);
  const H = F.farmHerd(k, [{ x: 0, z: 0, r: 4 }, { x: 10, z: 0, r: 4 }, { x: 20, z: 0, r: 4 }], { seed: 5 }); let out = 0, moved = 0;
  for (let t = 0; t < 120; t += 1 / 30) { H.frame(t, 1 / 30, null); for (const a of H.list) { const d = Math.hypot(a.x - a.hx, a.z - a.hz); if (d > 4.3) out++; moved = Math.max(moved, d); } }
  const a = H.list[0]; let min = 9; a.x = a.hx; a.z = a.hz; for (let t = 0; t < 3; t += 1 / 30) H.frame(t, 1 / 30, { x: a.hx - 1.5, z: a.hz }); min = Math.hypot(a.x - (a.hx - 1.5), a.z - a.hz);
  ok(`${k}: משוטט בתוך הרדיוס${k === 'farmDog' ? '' : ' ומתרחק מהשחקן'}`, !out && moved > 0.5 && (k === 'farmDog' || min > 1.9) && H.mesh.instanceMatrix.array.every(Number.isFinite), `עד ${moved.toFixed(1)} מ' · אחרי בריחה ${min.toFixed(1)} מ'`); H.dispose();
}
process.exit(bad ? 1 : 0);

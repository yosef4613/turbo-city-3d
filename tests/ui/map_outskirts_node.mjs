#!/usr/bin/env node
// שולי המפה בצפון (ui/map/outskirts.js), בלי דפדפן: החוף מתפתל אבל אף פעם לא מכסה ים אמיתי; פסי המים רצופים גם מעבר לטבלה של terrain (z≈-320);
// ובתוך השטח שנוסעים בו כל העצים נשארים, חוץ משורת הגבול.   node tests/ui/map_outskirts_node.mjs
import { northShore, shoreDist, mapTrees } from '../../src/systems/ui/map/outskirts.js';
import { coastSigned } from '../../src/shared/terrain.js';
import { edgeAt, edgeTrees } from '../../src/shared/world_edge.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i === '' ? '' : ' — ' + i}`); };
const Z = []; for (let z = 0; z >= -1430; z -= 5) Z.push(z);
const S = Z.map(northShore); ok('החוף מתפתל', Math.max(...S) - Math.min(...S) > 100, `${Math.min(...S).toFixed(0)}…${Math.max(...S).toFixed(0)}`);
let sea = 0, step = 0, sign = 0; const d = (x, z) => shoreDist(x, z, coastSigned(x, z));
for (const z of Z) { for (let x = -700; x < 56; x += 12) if (d(x, z) > 0) sea++; for (let x = -300; x < 500; x += 10) { const a = d(x, z); step = Math.max(step, Math.abs(a - d(x, z - 5)), Math.abs(a - d(x + 5, z))); if (z < -70 && Math.abs(x - northShore(z)) > 3 && a > 0 !== x > northShore(z)) sign++; } }
ok('ים אמיתי תמיד מצויר כים', sea === 0, sea); ok('בלי קפיצה בצבע המים, גם ב-z=-320', step < 26, step.toFixed(1)); ok('יבשה מימין לקו, ים משמאלו', sign === 0, sign);
ok('דרומית ל-z=0 כלום לא השתנה', [[300, 20], [60, 400], [-200, 5]].every(([x, z]) => d(x, z) === coastSigned(x, z)));
const inner = []; for (let x = 100; x < 3950; x += 97) for (let z = -950; z < 3950; z += 89) { const o = {}; if ((z > 20 || (x > 1020 && x < 2980)) && !(edgeAt(x, z, o) && o.d < 13)) inner.push([x, z, 'oak']); }
const belt = edgeTrees(() => false), T = mapTrees({ north: true, props: { trees: [...inner, ...belt] } }), H = new Set(T.map((t) => t[0] + ',' + t[1]));
ok('כל העצים שבתוך השטח נשארו', inner.every((t) => H.has(t[0] + ',' + t[1])), inner.length);
const left = belt.filter((t) => H.has(t[0] + ',' + t[1])).length; ok('שורת הגבול דלילה', left < belt.length * 0.35, `${left} מ-${belt.length}`);
const out = T.length - inner.length - left; ok('יער מעבר לגבול, בכמות סבירה', out > 800 && out < 4000, out);
const far = []; for (let z = -900; z < -300; z += 50) { let m = 0; for (const t of T) if (t[0] < 1000 && Math.abs(t[1] - z) < 25) m = Math.max(m, 1000 - t[0]); far.push(Math.round(m)); } ok('קצה היער לא ישר', Math.max(...far) - Math.min(...far) > 60, far.join(' '));
ok('בלי הצפון — העצים כמו שהם', mapTrees({ props: { trees: inner } }) === inner || mapTrees({ props: { trees: inner } }).length === inner.length);
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

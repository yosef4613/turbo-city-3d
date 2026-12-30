#!/usr/bin/env node
// חלקי השדרוג על כל הדגמים שאפשר לקנות (r8-tuning), בלי דפדפן: כל חלק נבנה בלי שגיאה ובלי NaN, מוסיף מעט משולשים, לא חורג מגודל סביר,
// ולא מרחף — כל גוש של החלק נוגע בפח או בגוש אחר שנוגע בו. ושמונת החישוקים, בכל גימור ועל כל סוג צמיג.   node tests/vehicles/tune.mjs
import fs from 'node:fs';
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildCar, buildWheel } from '../../src/systems/vehicles/mesh_car.js';
import { styled, fitsOf, tuneOf, cleanStyle, bodyOf, SLOTS, RIM_IDS, RIM_COLORS } from '../../src/systems/vehicles/tune.js';
let bad = 0; const t0 = Date.now(), ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const root = new URL('../../', import.meta.url), cars = JSON.parse(fs.readFileSync(new URL('data/economy/econ.json', root))).vehicles.list.map((v) => v.id), cfg = JSON.parse(fs.readFileSync(new URL('data/economy/tuning.json', root)));
const KEYS = ['shell', 'glass', 'detail', 'lights'], cnt = (g) => (g ? g.attributes.position.count / 3 : 0), tris = (G) => KEYS.reduce((n, k) => n + cnt(G[k]), 0), C = 0.05, key = (x, y, z) => ((x / C + 400) | 0) * 1e6 + ((y / C + 40) | 0) * 1e3 + ((z / C + 400) | 0);
// נקודות על המשולשים, במרווח של ~4 ס"מ
function sample(p, from, to, f) { for (let i = from; i < to; i += 3) { const a = i * 3, ab = [0, 1, 2].map((k) => p[a + 3 + k] - p[a + k]), ac = [0, 1, 2].map((k) => p[a + 6 + k] - p[a + k]), n = Math.min(160, Math.ceil(Math.max(Math.hypot(...ab), Math.hypot(...ac), Math.hypot(ab[0] - ac[0], ab[1] - ac[1], ab[2] - ac[2])) / 0.04)) || 1; for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) f(p[a] + (ab[0] * u + ac[0] * v) / n, p[a + 1] + (ab[1] * u + ac[1] * v) / n, p[a + 2] + (ab[2] * u + ac[2] * v) / n); } }
function floating(base, G) { // כמה תאים של 5 ס"מ בחלק החדש לא מחוברים לרכב
  const old = new Set(), add = new Set(); for (const k of KEYS) if (base[k]) sample(base[k].attributes.position.array, 0, base[k].attributes.position.count, (x, y, z) => old.add(key(x, y, z)));
  for (const k of KEYS) if (G[k]) sample(G[k].attributes.position.array, 0, G[k].attributes.position.count, (x, y, z) => { const q = key(x, y, z); if (!old.has(q)) add.add(q); });
  const D = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) D.push(a * 1e6 + b * 1e3 + c);
  const left = new Set(add), Q = []; for (const q of add) if (D.some((d) => old.has(q + d))) { Q.push(q); left.delete(q); }
  while (Q.length) { const q = Q.pop(); for (const d of D) if (left.has(q + d)) { left.delete(q + d); Q.push(q + d); } } return left.size;
}
const err = [], hang = [], big = [], far = []; let n = 0, mx = 0; const kinds = {};
for (const t of cars) {
  const info = mkInfo(t), F = fitsOf(info); if (!F) continue; kinds[bodyOf(info)] = (kinds[bodyOf(info)] || 0) + 1; const base = buildCar(info, 0), b0 = tris(base);
  const L = []; for (const k of ['spoiler', 'roof', 'skirt', 'bumper', 'exhaust']) for (const o of F[k]) L.push({ [k]: o }); if (F.lamps.includes('rally')) L.push({ lamps: 'rally' }); L.push({ pf: { e: 3, b: 3, g: 3, n: 2 } }, { pf: { e: 2, b: 1, g: 2, n: 1 } });
  for (const st of L) { const nm = t + ' ' + JSON.stringify(st).replace(/["{}]/g, ''); n++; try {
    const G = buildCar(styled(info, st), 0), d = tris(G) - b0; mx = Math.max(mx, d); if (d > 1400) big.push(nm + ' ' + d);
    let nan = 0; for (const k of KEYS) if (G[k]) { const p = G[k].attributes.position.array; for (let i = 0; i < p.length; i += 3) { if (!(Math.abs(p[i]) < info.w / 2 + 0.45 && p[i + 1] > -0.05 && p[i + 1] < info.h + 0.75 && Math.abs(p[i + 2]) < info.len / 2 + 0.6)) nan++; } } if (nan) far.push(nm + ' ' + nan);
    const h = floating(base, G); if (h > 2) hang.push(nm + ' ' + h); } catch (e) { err.push(nm + ' ' + e.message); } }
}
ok(`${n} צירופים של דגם וחלק נבנים`, n > 500 && !err.length, err.slice(0, 5).join(' ; ')); ok('כל סוגי המרכב', ['trunk', 'hatch', 'pickup', 'van', 'open', 'jeepopen', 'truck', 'moto', 'scooter', 'atv'].every((k) => kinds[k]), JSON.stringify(kinds));
ok('בתוך גבולות הרכב, בלי NaN', !far.length, far.slice(0, 6).join(' ; ')); ok('שום חלק לא מרחף', !hang.length, hang.length + ' ' + hang.slice(0, 12).join(' ; ')); ok('עד 1,400 משולשים לחלק', !big.length, 'הכבד ' + mx + ' ' + big.slice(0, 4).join(' ; '));
const W = new Map(); for (const r of RIM_IDS) for (const c of RIM_COLORS) for (const [st, rr, tw] of [['alloy', 0.335, 0.225], ['offroad', 0.4, 0.27], ['truck', 0.46, 0.3], ['sport', 0.31, 0.17]]) { const g = buildWheel(rr, tw, `c:${r}:${c}:${st}:0`, 0), a = g.attributes, s = a.position.array.reduce((q, v, i) => (q * 31 + Math.round(v * 1e4) * (i % 7 + 1)) % 1e9, 7) + '|' + a.color.array.reduce((q, v) => q + v, 0).toFixed(1); W.set(r + c + st, [s, cnt(g)]); }
const alloy = [...W].filter(([k]) => k.endsWith('alloy')).map(([, v]) => v); ok('48 חישוקים שונים, עד 1,300 משולשים', new Set(alloy.map((v) => v[0])).size === 48 && [...W.values()].every((v) => v[1] <= 1300), Math.max(...[...W.values()].map((v) => v[1])));
// הנתונים: לכל חלק שמתאים למשהו יש שם ומחיר, ולהפך
const miss = []; for (const t of cars) { const F = fitsOf(mkInfo(t)); if (F) for (const s of SLOTS) if (s !== 'plate') for (const o of F[s]) { const p = cfg.parts.find((q) => q.id === s); if (!p || !p.options.some((q) => q.id === o && q.price > 0 && q.name)) miss.push(s + ':' + o); } } ok('שם ומחיר לכל חלק', !miss.length, [...new Set(miss)].join(','));
const I = mkInfo('sedan'); ok('שמירה פגומה לא מפילה', cleanStyle(I, { rim: 'xx', tint: 9, plate: '<b>', wrap: 3, spoiler: 'bar' }) === null || JSON.stringify(cleanStyle(I, { rim: 'xx', tint: 9, plate: '<b>', wrap: 3, spoiler: 'bar' })) === '{"plate":"B"}'); ok('רק עטיפה, חלונות ולוחית: הגאומטריה של המפעל', tuneOf(I, { wrap: 'wave', tint: 2, plate: 'A1' }).gkey === ''); ok('אופניים, סירה ואוטובוס: בלי שדרוגים', !fitsOf(mkInfo('bicycle')) && !fitsOf(mkInfo('motorboat')) && !fitsOf(mkInfo('bus')));
console.log(`${bad ? `נכשלו ${bad}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(bad ? 1 : 0);

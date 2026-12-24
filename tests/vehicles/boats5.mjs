#!/usr/bin/env node
// r5-boats — הצורה של 10 הדגמים של חנות הסירות (בלי דפדפן): לכל דגם — נבנה בלי NaN, אותם attributes כמו 3 הסירות של הסיפור, משולשים
// בתקציב, צורה שונה מהאחרים; כל דרגת שדרוג וכל צבע פס משנים את הגאומטריה; הפנסים יושבים על הסירה; והמושב — ליד משטח ישיבה.
// שימוש: node tests/vehicles/boats5.mjs
import { mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildBoat } from '../../src/systems/vehicles/mesh_boat.js';
import { MODELS, upMax } from '../../src/systems/boats/catalog.js';

let fail = 0, n = 0;
const ok = (name, bad) => { n++; if (bad.length) fail++; console.log(`${bad.length ? '✗' : '✓'} ${name}${bad.length ? ' — ' + bad.join('; ') : ''}`); };
const PARTS = ['shell', 'glass', 'detail', 'lights'], KEYS = Object.fromEntries(PARTS.map((p) => [p, Object.keys(buildBoat(mkInfo('motorboat'))[p].attributes).join()]));
const tris = (G) => PARTS.reduce((s, p) => s + G[p].attributes.position.count / 3, 0);
const sig = (G) => { let h = 0; for (const p of PARTS) for (const k of ['position', 'aPaint', 'color']) { const a = G[p].attributes[k]; if (a) for (const v of a.array) h = (h * 31 + Math.round(v * 1e4)) | 0; } return h; };
const LIM = { jet: [5000, 5000], small: [9000, 10500], medium: [16000, 16000], large: [16000, 16000] }; // [מהמפעל, עם כל השדרוגים]
const nan = [], keys = [], over = [], same = [], nav = [], seat = [], sigs = new Map(), rows = [];
for (const m of MODELS) {
  const info = mkInfo(m.vtype), up0 = { engine: 0, tank: 0, fishing: m.fish0, elec: 0, design: 0 }, G = buildBoat(info), full = { ...up0 };
  const s0 = sig(G); if (sigs.has(s0)) same.push(`${m.id} = ${sigs.get(s0)}`); sigs.set(s0, m.id);
  if (sig(buildBoat(info, { stripe: null, up: up0 })) !== s0) same.push(`${m.id}: הציוד מהמפעל שונה מ-custom ריק`);
  if (sig(buildBoat(info, { stripe: '#16857a', up: up0 })) === s0) same.push(`${m.id}: צבע הפס לא נראה`);
  for (const c of ['engine', 'tank', 'fishing', 'elec', 'design']) {
    let last = s0; const max = c === 'design' ? 2 : upMax(m, c);
    for (let l = up0[c] + 1; l <= max; l++) { const s = sig(buildBoat(info, { stripe: null, up: { ...up0, [c]: l } })); if (s === last || s === s0) same.push(`${m.id}: ${c} ${l} לא מוסיף כלום`); last = s; }
    full[c] = max;
  }
  const F = buildBoat(info, { stripe: null, up: full }), t = [tris(G), tris(F)];
  t.forEach((v, i) => { if (v > LIM[m.cls][i]) over.push(`${m.id}: ${v}`); });
  for (const Q of [G, F]) for (const p of PARTS) { if (Object.keys(Q[p].attributes).join() !== KEYS[p]) keys.push(`${m.id}/${p}`); for (const k of Object.keys(Q[p].attributes)) if (Q[p].attributes[k].array.some((v) => !Number.isFinite(v))) nan.push(`${m.id}/${p}/${k}`); }
  // הפנסים: יש קודקוד של הסירה (לא של הפנס עצמו) עד 25 ס"מ מתחת לכל אחד. המושב: משטח אופקי בגובה 0.42 מ' מעל הרצפה
  const V = []; for (const p of ['shell', 'detail']) { const a = G[p].attributes.position.array; for (let i = 0; i < a.length; i += 3) V.push([a[i], a[i + 1], a[i + 2]]); }
  const near = (x, y, z, r, y0, y1) => V.some((v) => v[1] > y + y0 && v[1] < y + y1 && Math.hypot(v[0] - x, v[2] - z) < r);
  const N = info.nav; for (const [k, [x, y, z]] of [['mast', N.mast], ['side', N.side], ['side', [N.side[0], -N.side[1], N.side[2]]], ['stern', N.stern]]) if (m.id !== 'F-1100' && !near(y, z, -x, 0.6, -0.3, -0.105)) nav.push(`${m.id}: ${k}`);
  const [sx, sy, sz] = info.seatAt; if (!near(sy, sz + 0.42, -sx, 0.4, -0.12, 0.12)) seat.push(m.id);
  rows.push([m.id, ...t]);
}
ok('בלי NaN', nan); ok('אותם attributes כמו בסירות הקיימות', keys); ok('משולשים בתקציב (מהמפעל / עם כל השדרוגים)', over);
ok('כל דגם שונה, וכל שדרוג ופס משנים את הסירה', same); ok('הפנסים יושבים על הסירה', nav); ok('המושב של הנהג — על משטח ישיבה', seat);
for (const [id, a, b] of rows) console.log(id.padEnd(8), String(a).padStart(6), String(b).padStart(6));
console.log(fail ? `נכשלו ${fail} מתוך ${n}` : `עברו ${n} מתוך ${n}`);
process.exit(fail ? 1 : 0);

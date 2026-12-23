#!/usr/bin/env node
// בדיקת הצורות של 11 הגידולים (בלי דפדפן): קיום, תקציב, מספרים תקינים, גבהים, הבדל בין השלבים, התאמה בין ה-lod-ים.
import fs from 'node:fs';
import { cropGeo, CROP_ROWS, CROP_IDS, PATCH } from '../../src/systems/farm/crops_geo.js';

const err = []; const ok = (c, m) => { if (!c) err.push(m); };
const ids = JSON.parse(fs.readFileSync(new URL('../../data/farm/farm.json', import.meta.url), 'utf-8')).crops.map((c) => c.id);
ok(ids.length === 11 && ids.every((i) => CROP_IDS.includes(i)) && CROP_IDS.length === 11, 'הרשימה לא זהה ל-farm.json');
for (const i of ids) ok(CROP_ROWS[i] >= 0.9 && CROP_ROWS[i] <= 1.7, `${i}: מרחק שורות ${CROP_ROWS[i]}`);
// הגובה בשלב 4 (בבצל ובתפוח האדמה הגובה המלא בשלב 3 — אחר כך העלים נופלים)
const FULL = { wheat: 0.9, corn: 2.1, sunflower: 1.8, tomato: 1.4, cucumber: 1.3, pepper: 0.7, strawberry: 0.3, melon: 0.25, potato: 0.5, onion: 0.45, veg: 0.3 };
const cap = (id, st, lod) => (lod ? 26 : st === 1 ? 50 : ['corn', 'sunflower', 'tomato'].includes(id) ? 190 : 150);
const table = [], tot = [0, 0];
for (const id of ids) {
  const row = { id }; const info = [];
  for (const lod of [0, 1]) for (let st = 1; st <= 4; st++) {
    const g = cropGeo(id, st, lod), t = g.count / 3, tag = `${id}/${st}/lod${lod}`;
    ok(Number.isInteger(t) && t > 0, `${tag}: ריק`); ok(t <= cap(id, st, lod), `${tag}: ${t} משולשים, מותר ${cap(id, st, lod)}`);
    ok(g.p.length === g.count * 3 && g.n.length === g.count * 3 && g.c.length === g.count * 3 && g.s.length === g.count, `${tag}: אורכי מערכים`);
    let bad = 0, y0 = 9, y1 = -9, x1 = 0, z1 = 0, deg = 0; const col = [0, 0, 0], bins = {}, acc = {}; let accA = 0; let A = 0;
    for (const a of [g.p, g.n, g.c, g.s]) for (const v of a) if (!Number.isFinite(v)) bad++;
    ok(!bad, `${tag}: ${bad} ערכים לא תקינים`);
    for (let i = 0; i < g.count; i++) {
      const [x, y, z] = g.p.subarray(i * 3, i * 3 + 3); y0 = Math.min(y0, y); y1 = Math.max(y1, y); x1 = Math.max(x1, Math.abs(x)); z1 = Math.max(z1, Math.abs(z));
      ok(Math.abs(Math.hypot(...g.n.subarray(i * 3, i * 3 + 3)) - 1) < 1e-4, `${tag}: נורמל לא מנורמל`);
      ok(g.s[i] >= 0 && g.s[i] <= 1, `${tag}: נדנוד ${g.s[i]}`);
      ok(g.c.subarray(i * 3, i * 3 + 3).every((v) => v >= 0 && v < 1.6), `${tag}: צבע מחוץ לטווח`);
    }
    for (let i = 0; i < t; i++) {
      const p = g.p.subarray(i * 9, i * 9 + 9), u = [3, 4, 5].map((k) => p[k] - p[k - 3]), v = [6, 7, 8].map((k) => p[k] - p[k - 6]);
      const a = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; if (a < 1e-7) deg++;
      const mean = [0, 1, 2].map((k) => (g.c[i * 9 + k] + g.c[i * 9 + 3 + k] + g.c[i * 9 + 6 + k]) / 3), key = mean.map((v) => Math.round(Math.sqrt(Math.max(0, v)) * 7)).join(); bins[key] = (bins[key] || 0) + a;
      if (mean[0] > 0.35 && mean[0] > mean[1] * 1.05) { const q = mean.map((v) => Math.round(v * 3)).join(); acc[q] = (acc[q] || 0) + a; accA += a; } // פרח או פרי: בהיר ולא ירוק
      A += a; for (let k = 0; k < 3; k++) col[k] += a * (g.c[i * 9 + k] + g.c[i * 9 + 3 + k] + g.c[i * 9 + 6 + k]) / 3;
    }
    ok(!deg, `${tag}: ${deg} משולשים מנוונים`); ok(y0 >= -0.0501, `${tag}: y=${y0}`);
    ok(x1 <= PATCH.len / 2 + 0.55 && z1 <= CROP_ROWS[id] / 2 + 0.35, `${tag}: חורג מהטלאי ‏x ${x1.toFixed(2)} z ${z1.toFixed(2)}`);
    const h = cropGeo(id, st, lod); ok(h.p.every((v, i) => v === g.p[i]) && h.c.every((v, i) => v === g.c[i]), `${tag}: לא דטרמיניסטי`);
    info[lod * 4 + st - 1] = { h: y1, col: col.map((v) => v / A), acc: Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, v / accA])), accA: accA / A, bins: Object.fromEntries(Object.entries(bins).map(([k, v]) => [k, v / A])) }; tot[lod] += t; row[`t${st}${lod ? "'" : ''}`] = t; if (!lod) row['h' + st] = +y1.toFixed(2);
  }
  const top = Math.max(info[2].h, info[3].h); ok(Math.abs(top - FULL[id]) <= Math.max(0.07, FULL[id] * 0.1), `${id}: גובה מלא ${top.toFixed(2)}, צריך ${FULL[id]}`);
  for (let s = 0; s < 3; s++) { // בין כל שני שלבים רצופים: גובה שונה ב-15%, או שלפחות 10% מהשטח בצבע אחר, או שהפרחים/הפירות בצבע אחר
    const a = info[s], b = info[s + 1], keys = new Set([...Object.keys(a.bins), ...Object.keys(b.bins)]); let d = 0, e = 0; for (const k of keys) d += Math.abs((a.bins[k] || 0) - (b.bins[k] || 0)) / 2;
    if (Math.min(a.accA, b.accA) < 0.002 && Math.max(a.accA, b.accA) > 0.01) e = 1; // לאחד יש פרחים/פירות ולשני אין
    else if (Math.max(a.accA, b.accA) > 0.01) for (const k of new Set([...Object.keys(a.acc), ...Object.keys(b.acc)])) e += Math.abs((a.acc[k] || 0) - (b.acc[k] || 0)) / 2;
    ok(Math.abs(a.h - b.h) / Math.max(a.h, b.h) > 0.15 || d > 0.1 || e > 0.5, `${id}: שלבים ${s + 1} ו-${s + 2} דומים מדי (גובה ${a.h.toFixed(2)}/${b.h.toFixed(2)}, צבע ${d.toFixed(2)}, פרי ${e.toFixed(2)})`);
  }
  for (let s = 0; s < 4; s++) ok(Math.abs(info[s].h - info[s + 4].h) <= Math.max(0.06, info[s].h * 0.12), `${id}/${s + 1}: גובה lod1 ${info[s + 4].h.toFixed(2)} מול ${info[s].h.toFixed(2)}`);
  table.push(row);
}
console.table(table);
console.log(`ממוצע לטלאי: lod0 ${(tot[0] / 44).toFixed(1)} · lod1 ${(tot[1] / 44).toFixed(1)} משולשים`);
if (err.length) { console.error('נכשל:\n' + [...new Set(err)].join('\n')); process.exit(1); }
console.log('עבר: 11 גידולים × 4 שלבים × 2 lod');

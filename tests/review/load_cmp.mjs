#!/usr/bin/env node
// ההפרש בזמן הטעינה בין שתי בניות (load_prof.mjs --json): node tests/review/load_cmp.mjs a.json b.json [--n 60]
import fs from 'node:fs';
const [a, b] = process.argv.slice(2, 4).map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))), N = process.argv.includes('--n') ? Number(process.argv[process.argv.indexOf('--n') + 1]) : 60;
const s = (x) => (x / 1000).toFixed(1);
console.log(`קיר ${s(a.wall)} → ${s(b.wall)} · עסוק ${s(a.busy)} → ${s(b.busy)} · פנוי ${s(a.idle)} → ${s(b.idle)}`);
for (const [t, f, n] of [['קבצים (עצמי)', 'files', N / 2], ['כולל', 'inc', N]]) {
  console.log(t); const K = new Set([...Object.keys(a[f]), ...Object.keys(b[f])]);
  for (const k of [...K].sort((p, q) => (b[f][q] || 0) - (a[f][q] || 0) - (b[f][p] || 0) + (a[f][p] || 0)).slice(0, n)) console.log(`${Math.round((b[f][k] || 0) - (a[f][k] || 0)).toString().padStart(6)}  ${Math.round(a[f][k] || 0)} → ${Math.round(b[f][k] || 0)}  ${k}`);
}

#!/usr/bin/env node
// מי מאחורי הפריימים הכבדים של השער (מכונה 91): TC3D_DIST=… node tests/perf/cpu_drive.mjs … --nodraw --perframe a.json
//   node tests/review/p99_who.mjs a.json [b.json …] [--skip 60] [--top 0.02]
// לכל קובץ: אחוזונים, ובפריימים הכבדים (2% העליונים) — כמה כל מערכת מוסיפה מעל החציון שלה. ‎--skip: פריימי ההתחלה בנפרד.
import fs from 'node:fs';
const argv = process.argv.slice(2), opt = (k, d) => (argv.includes(k) ? Number(argv[argv.indexOf(k) + 1]) : d);
const SKIP = opt('--skip', 60), TOP = opt('--top', 0.02);
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
for (const f of argv.filter((x) => x.endsWith('.json'))) {
  const all = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [name, F] of [['התחלה 0–' + SKIP, all.slice(0, SKIP)], ['אחרי', all.slice(SKIP)]]) {
    const w = F.map((x) => x.w), keys = [...new Set(F.flatMap((x) => Object.keys(x)))].filter((k) => k !== 'w'), med = {};
    for (const k of keys) med[k] = q(F.map((x) => x[k] || 0), 0.5);
    const cut = q(w, 1 - TOP), H = F.filter((x) => x.w >= cut);
    const add = keys.map((k) => [k, H.reduce((s, x) => s + (x[k] || 0) - med[k], 0) / H.length]).sort((a, b) => b[1] - a[1]).slice(0, 7);
    console.log(`${f.split('/').pop()} ${name}: p50 ${q(w, 0.5)} p95 ${q(w, 0.95)} p99 ${q(w, 0.99)} מרבי ${Math.max(...w)} · ${H.length} כבדים מעל ${cut}: ${add.map(([k, v]) => k + ' +' + v.toFixed(2)).join(' ')}`);
  }
}

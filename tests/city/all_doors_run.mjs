#!/usr/bin/env node
// מריץ את כל החלקים של tests/city/all_doors.mjs, שני דפדפנים במקביל (כל חלק כדקה), ומסכם כמה דלתות נבדקו וכמה נכשלו.
//   node tests/city/all_doors_run.mjs [dist] [--sets=rooms,lobbies,places,garage,home,missions,locked,shops] [--log=קובץ]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), dist = argv.find((a) => !a.startsWith('--')) || process.env.TC3D_DIST || 'dist';
const opt = (k, d) => { const a = argv.find((q) => q.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const PARTS = { rooms: 12, lobbies: 45, places: 4, garage: 3, home: 2, missions: 8, locked: 3, shops: 48 }, log = opt('log', '');
const jobs = opt('sets', Object.keys(PARTS).join(',')).split(',').flatMap((s) => Array.from({ length: PARTS[s] }, (_, i) => [s, i + 1, PARTS[s]]));
const total = {}, bad = []; let crashed = 0;
const one = ([set, i, k]) => new Promise((res) => {
  let out = ''; const p = spawn(process.execPath, [path.join(HERE, 'all_doors.mjs'), dist, '--set=' + set, `--part=${i}/${k}`, ...argv.filter((a) => a.startsWith('--vis='))]);
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', () => {
    const L = out.split('\n'), T = (total[set] ||= { ok: 0, bad: 0 });
    for (const l of L) { if (/קונסול נקי/.test(l) && l[0] === '✓') continue; if (l[0] === '✓') T.ok++; else if (l[0] === '✗') { T.bad++; bad.push(`[${set} ${i}/${k}] ${l}`); } }
    const end = /(\d+)\/(\d+) עברו.*/.exec(out); if (!end) { crashed++; bad.push(`[${set} ${i}/${k}] נפל: ${out.slice(-300)}`); }
    console.log(`${set} ${i}/${k}: ${end ? end[0] : 'נפל'}`); if (log) fs.appendFileSync(log, `== ${set} ${i}/${k}\n${out}\n`); res();
  });
});
await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
console.log('\n' + Object.entries(total).map(([s, t]) => `${s}: ${t.ok}/${t.ok + t.bad}`).join(' · ') + (bad.length ? '\n' + bad.join('\n') : '\nהכול עבר')); process.exit(bad.length || crashed ? 1 : 0);

#!/usr/bin/env node
// פרק 9 ברצף: מ-m42 עד הסוף, כל משימה נפתחת מהשמירה שאחרי הקודמת, ורק אם המשחק מציע אותה. הסדר — כמו בדף.
//   TC3D_DIST=<בנייה> node tests/missions/ch9_seq.mjs [--from=m47] [--dir=<תיקיית שמירות>]
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), opt = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const DIR = path.resolve(opt('dir', '/tmp/tc3d_seq9')), DIST = path.resolve(process.env.TC3D_DIST || 'dist'); fs.mkdirSync(DIR, { recursive: true });
const WHO = { m43: 'ch9_135', m44: 'ch9d_play', m45: 'ch9d_play', m46: 'ch9e_play', m47: 'ch9d_play', m48: 'ch9d_play', m49: 'ch9e_play', m50: 'ch9e_play', m51: 'ch9b_play', m52: 'ch9b_play', m53: 'ch9_135', m54: 'ch9e_play', m55: 'ch9_135', m56: 'ch9_135' }, ids = Object.keys(WHO), at = Math.max(0, ids.indexOf(opt('from', 'm43')));
const run = (file, args, env) => spawnSync('node', [path.join(HERE, file + '.mjs'), ...args], { env: { ...process.env, TC3D_DIST: DIST, ...env }, encoding: 'utf8', timeout: 1500000 });
if (at === 0) { const r = run('ch9_135', ['--prep'], { TC3D_SEQ_OUT: path.join(DIR, 'm42.json') }); if (!fs.existsSync(path.join(DIR, 'm42.json'))) { console.log('✗ אין שמירת פתיחה', r.stdout.slice(-600), r.stderr.slice(-600)); process.exit(1); } }
let bad = 0;
for (let i = at; i < ids.length; i++) {
  const id = ids[i]; if (!fs.existsSync(path.join(HERE, WHO[id] + '.mjs'))) { console.log(`· ${id} — עוד אין לה בדיקה, מדלגים`); continue; }
  const prev = ids.slice(0, i).reverse().find((q) => fs.existsSync(path.join(DIR, q + '.json'))) || 'm42', out = path.join(DIR, id + '.json'); fs.rmSync(out, { force: true }); const t = Date.now();
  const r = run(WHO[id], ['--only=' + id, '--dist=' + DIST, '--max=1400'], { TC3D_SEQ_IN: path.join(DIR, prev + '.json'), TC3D_SEQ_OUT: out }), ok = r.status === 0 && fs.existsSync(out), says = (r.stdout.match(/ברצף: .*/) || [''])[0];
  console.log(`${ok ? '✓' : '✗'} ${id} — ${says} · ${Math.round((Date.now() - t) / 1000)} שנ'`); if (!ok) { bad++; console.log(r.stdout.split('\n').filter((l) => /✗|!!|⚠/.test(l)).slice(0, 6).join('\n'), r.stderr.slice(-300)); fs.rmSync(out, { force: true }); break; }
}
console.log(bad ? `✗ ${bad} נכשלו` : 'הפרק שוחק ברצף, מהתחלה ועד הסוף'); process.exit(bad ? 1 : 0);

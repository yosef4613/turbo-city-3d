#!/usr/bin/env node
// שימוש: node tests/chapters/ch3/fail_all.mjs [--build] [--shots] [--only=m11,m13]
// מריץ את כל מטריצת הכישלונות של פרק 3 (תסריט לכל משימה, אחד אחרי השני — דפדפן אחד בכל פעם) ומדפיס טבלה:
// משימה × סוג כישלון → הודעה · מקום אחרי נסה שוב · רכב שלם · סיום · פעמיים ברצף · "לא עכשיו"+G.
// ✓ עובר · ✗ נכשל · — לא נבדק/לא רלוונטי. יציאה ≠0 כשתסריט אחד לפחות נכשל.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (argv.includes('--build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const SCRIPTS = [
  ['m11', 'fail_m11.mjs'], ['m11time', 'fail_m11_time.mjs'], ['m12', 'fail_m12.mjs'], ['m13', 'fail_m13.mjs'],
  ['m14', 'fail_m14.mjs'], ['m15', 'fail_m15.mjs'], ['normal', 'fail_normal.mjs'],
];
const OUT = process.env.CH3_FAIL_OUT || '/tmp/ch3/fail';
fs.mkdirSync(OUT, { recursive: true });
const matrix = [];
const status = [];
for (const [id, file] of SCRIPTS) {
  if (only.length && !only.includes(id)) continue;
  if (!fs.existsSync(path.join(HERE, file))) continue;
  const t0 = Date.now();
  console.log(`\n=== ${file} ===`);
  const r = spawnSync('node', [path.join(HERE, file), ...(argv.includes('--shots') ? ['--shots'] : [])], { cwd: ROOT, encoding: 'utf8', timeout: 45 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
  const text = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(OUT, `all_${id}.log`), text);
  for (const line of text.split('\n')) {
    if (/^[✓✗] /.test(line)) console.log(line);
    if (line.startsWith('MATRIX ')) { try { matrix.push(JSON.parse(line.slice(7))); } catch { /* */ } }
  }
  status.push({ id, file, code: r.status, secs: Math.round((Date.now() - t0) / 1000) });
}
const TYPES = { time: 'נגמר הזמן', lost: 'איבוד המטרה', busted: 'נתפסת', wreck: 'רכב הרוס', water: 'מים', jump_slow: 'קפיצה איטית', jump_fast: 'קפיצה מהירה מדי', exit: 'יציאה מהרכב', away: 'יציאה מהאזור', abort: 'נטישה', normal: 'משחק רגיל' };
const mk = (v) => (v === true ? '✓' : v === false ? '✗' : '—');
console.log('\n## מטריצת הכישלונות — פרק 3\n');
console.log('| משימה | כישלון | הודעה | מקום | רכב שלם | סיום | פעמיים | לא עכשיו+G | הערה |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const m of matrix) {
  if (!m.rows) continue;
  for (const [k, r] of Object.entries(m.rows)) console.log(`| ${m.id} | ${TYPES[k] || k} | ${mk(r.msg)} | ${mk(r.place)} | ${mk(r.car)} | ${mk(r.finish)} | ${mk(r.twice)} | ${mk(r.later)} | ${r.note || ''} |`);
}
const tm = matrix.find((m) => m.id === 'm11time');
if (tm) for (const x of tm.runs) console.log(`m11 זמן: ${x.from} · ${x.dist} מ' · תקרה ${x.cap} קמ"ש → ${x.secs} שנ' ${x.reached ? '' : '(לא הגיע)'}`);
console.log('\n' + status.map((s) => `${s.code === 0 ? '✓' : '✗'} ${s.file} (${s.secs} שנ')`).join('\n'));
process.exit(status.some((s) => s.code !== 0) ? 1 : 0);

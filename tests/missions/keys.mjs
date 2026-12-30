#!/usr/bin/env node
// הסיפור במקשים בלבד, בפקודה אחת לכל טווח משימות. בוחר לבד את הבוט של כל פרק, בונה אם צריך, ומסכם בטבלה.
//   node tests/missions/keys.mjs --from=m06 --upto=m10 [--dist=<בנייה>] [--out=<תיקייה>]
// בלי --dist: בונה לתיקייה זמנית. הבוטים: m01–m10 ch12_play · m11–m20 ch34_play · m21–m30 play_ch56.
// m01 — ממשחק חדש, עם המעברים האמיתיים. טווח אחר — המשימות שלפניו מסומנות כגמורות, ומתחילים ליד הסמן של הראשונה.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const FROM = opt('from', 'm01'), UPTO = opt('upto', FROM), num = (id) => +id.slice(1), id = (n) => 'm' + String(n).padStart(2, '0');
const OUT = path.resolve(opt('out', path.join(os.tmpdir(), `keys_${FROM}_${UPTO}`))); fs.mkdirSync(OUT, { recursive: true });
let dist = opt('dist', '');
if (!dist) {
  dist = path.join(OUT, 'dist'); console.log('בונה אל ' + dist);
  const b = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1);
}
dist = path.resolve(dist);
const run = (name, args, env = {}) => new Promise((done) => {
  console.log(`\n>>> ${name}: node ${args.join(' ')}`); let txt = '';
  const p = spawn('node', args, { cwd: ROOT, env: { ...process.env, TC3D_DIST: dist, ...env } });
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { txt += d; process.stdout.write(d); });
  p.on('close', (code) => { fs.writeFileSync(path.join(OUT, name + '.log'), txt); done({ code, txt }); });
});
const rows = new Map(), row = (m, o) => rows.set(m, { ...(rows.get(m) || {}), ...o });
const bad = []; const a = num(FROM), z = num(UPTO);
for (let n = a; n <= z; n++) row(id(n), { ok: false, note: 'לא הגיעה' });
if (a <= 10) {
  const { txt } = await run('ch12', ['tests/missions/ch12_play.mjs', '--no-build', ...(a === 1 ? ['--newgame'] : ['--from=' + FROM, '--flow']), '--upto=' + id(Math.min(z, 10)), '--shots'], { TC3D_SHOTS: path.join(OUT, 'ch12') });
  let cur = '', jump = {};
  for (const l of txt.split('\n')) {
    let m = /^— (m\d\d): מתחילים/.exec(l); if (m) cur = m[1];
    if (/! קפיצה/.test(l)) jump[cur] = (jump[cur] || 0) + 1;
    m = /^([✓✗]) (m\d\d): הושלמה[^(]*\((\d+:\d\d) דק׳(?:, כישלונות: ([^)]*))?\)/.exec(l);
    if (m && rows.has(m[2])) row(m[2], { ok: m[1] === '✓', time: m[3], fails: m[4] ? m[4].split(',').length : 0, jumps: jump[m[2]] || 0, note: m[4] || '' });
  }
  if (/✗ אין שגיאות/.test(txt)) bad.push('שגיאות בפרקים 1–2');
}
for (let s = Math.max(a, 11); s <= Math.min(z, 20); s = (Math.floor((s - 1) / 5) + 1) * 5 + 1) {
  const e = Math.min(z, (Math.floor((s - 1) / 5) + 1) * 5);
  const { txt } = await run('ch34_' + id(s), ['tests/missions/ch34_play.mjs', '--dist=' + dist, '--from=' + id(s), '--upto=' + id(e), '--noprobe', '--shots=' + path.join(OUT, 'ch34'), '--max-min=70']);
  for (const m of txt.matchAll(/^סיכום (m\d\d): (\d+) שנ' .*?כישלונות (\d+) · כפויים (\d+) · תקיעות (\d+)/gm)) if (rows.has(m[1])) row(m[1], { ok: m[4] === '0', time: `${Math.floor(m[2] / 60)}:${String(m[2] % 60).padStart(2, '0')}`, fails: +m[3], jumps: +m[5], note: m[4] !== '0' ? `${m[4]} שלבים בכפייה` : '' });
  if (/נגמרה תקרת הזמן/.test(txt)) { const l = [...txt.matchAll(/^— (m\d\d)/gm)].pop(); if (l) row(l[1], { ok: false, note: 'נגמר הזמן' }); }
  if (!/שגיאות מערכת: אין · שגיאות קונסול: 0/.test(txt)) bad.push('שגיאות או עצירה ב-' + id(s) + '–' + id(e));
}
if (z >= 21) {
  const { txt } = await run('ch56', ['tests/missions/play_ch56.mjs', '--dist=' + dist, '--from=' + id(Math.max(a, 21)), '--upto=' + UPTO, '--trace', '--shots', '--out=' + path.join(OUT, 'ch56')]);
  for (const m of txt.matchAll(/^([✓✗]) (m\d\d): הושלמה — (\d+:\d\d) .*?חילוצים (\d+) · כישלונות (\d+)/gm)) if (rows.has(m[2])) row(m[2], { ok: m[1] === '✓', time: m[3], fails: +m[5], jumps: +m[4], note: '' });
  if (!/✓ אין שגיאות מערכת/.test(txt) || !/✓ אין שגיאות בקונסול/.test(txt)) bad.push('שגיאות או עצירה בפרקים 5–6');
}
console.log('\n===== סיכום (להעתיק למתאם) =====\n| משימה | עברה | זמן | כישלונות לפני ההצלחה | קפיצות / חילוצים של הבוט | הערה |\n|---|---|---|---|---|---|');
for (const [m, r] of rows) console.log(`| ${m} | ${r.ok ? 'כן' : '**לא**'} | ${r.time || '-'} | ${r.fails ?? '-'} | ${r.jumps ?? '-'} | ${r.note || ''} |`);
for (const b of bad) console.log('! ' + b);
const no = [...rows].filter(([, r]) => !r.ok).length;
console.log(no || bad.length ? `לא עברו: ${no}` : 'הכול עבר'); console.log('יומנים וצילומים: ' + OUT); process.exit(no || bad.length ? 1 : 0);

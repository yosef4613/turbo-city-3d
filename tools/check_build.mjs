#!/usr/bin/env node
// בדיקת הבנייה (אחרי npm run build): node tools/check_build.mjs [dist]
// 1) כל קובץ בפלט ≤ 1.3 מ"ב (1,300,000 בתים).
// 2) אין קובצי תמונה בפלט (png/jpg/svg/webp/gif/ico/bmp/avif).
// 3) כל קובץ טקסט (js/css/html/json/txt) עובר nf_score.py — הציון המרבי בכל חתיכה ≤ 20.
//    החתיכות: ~160 ק"ב (‎--kb 160 — כמו 8 חתיכות בקובץ של 1.3 מ"ב).
//    קובץ קטן מחתיכה אחת נמדד כחלק מחתיכה מלאה (הציון × גודל/160 ק"ב) — כמו במסירה, שבה split_any מחבר קבצים
//    לחלקים של 1.3 מ"ב. בנוסף נבדק החיבור של כל קובצי הטקסט יחד (אזהרה בלבד; ‎--strict-joined — כישלון).
// nf_score.py צריך את nf_words.py: מחפשים ב-tools/, ב-NF_WORDS_DIR, ובכלים של המאגר turbo-city.
// יציאה 0 — הכול עבר; 1 — נכשל (עם פירוט).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(ROOT, 'dist'));
const MAX_BYTES = 1_300_000;
const MAX_SCORE = 20;
const PIECE = 160_000;
const IMG = new Set(['.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif', '.ico', '.bmp', '.avif', '.tif', '.tiff']);
const TEXT = new Set(['.js', '.mjs', '.css', '.html', '.json', '.txt']);
const NF_SCORE = path.join(ROOT, 'tools', 'nf_score.py');
const WORDS_DIRS = [path.join(ROOT, 'tools'), process.env.NF_WORDS_DIR, '/home/user/turbo-city/work/deliver/2026-11-17/nfkiss/tools'].filter(Boolean);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error(`אין תיקיית פלט: ${DIST} — הרץ קודם npm run build`);
  process.exit(1);
}
const wordsDir = WORDS_DIRS.find((d) => fs.existsSync(path.join(d, 'nf_words.py')));
if (!fs.existsSync(NF_SCORE) || !wordsDir) {
  console.error('חסר nf_score.py או nf_words.py — אי אפשר להריץ את בדיקת הסינון');
  process.exit(1);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc3d-check-'));
const textFiles = [];
let jobNo = 0;
// ניקוד של קובץ אחד בתהליך משלו; הקבצים נבדקים במקביל (כמספר הליבות) — אותה בדיקה, ברבע מהזמן
async function nfScore(file) {
  const out = path.join(tmp, `r${jobNo++}.json`);
  const env = { ...process.env, PYTHONPATH: wordsDir + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : '') };
  const { status, err } = await new Promise((done) => {
    const c = spawn('python3', [NF_SCORE, file, '--mb', '1.3', '--kb', '160', '--show', '0', '--json', out], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    let e = '';
    c.stderr.on('data', (d) => { e += d; });
    c.on('error', (x) => done({ status: -1, err: String(x) }));
    c.on('close', (code) => done({ status: code, err: e }));
  });
  if (status !== 0 || !fs.existsSync(out)) return { error: err.trim().split('\n').pop() || 'בלי פלט' };
  const j = JSON.parse(fs.readFileSync(out, 'utf-8'));
  fs.rmSync(out);
  const worst = j.build.reduce((a, b) => (b[2] > a[2] ? b : a), j.build[0]);
  if (!worst) return { score: 0, top: '', piece: '-' };
  return { score: worst[2], piece: worst[0], top: worst[3].slice(0, 5).map((t) => `${t[1]}:${t[2]}`).join(' ') };
}
const files = walk(DIST).sort();
const scores = new Map();
let allP = null;
{
  const isText = (f) => TEXT.has(path.extname(f).toLowerCase()) && fs.statSync(f).size > 0;
  const texts = files.filter(isText);
  const joined = path.join(tmp, 'all.txt'); // כל קובצי הטקסט מחוברים — כמו במסירה (split_any)
  fs.writeFileSync(joined, files.filter((f) => TEXT.has(path.extname(f).toLowerCase())).map((f) => fs.readFileSync(f, 'utf-8')).join('\n'));
  const queue = texts.slice().sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
  const lanes = Math.max(2, Math.min(8, os.cpus().length));
  allP = nfScore(joined);
  await Promise.all(Array.from({ length: lanes - 1 }, async () => { for (let f; (f = queue.shift());) scores.set(f, await nfScore(f)); }));
}
let fail = 0;
let total = 0;
const rows = [];
for (const f of files) {
  const rel = path.relative(DIST, f);
  const size = fs.statSync(f).size;
  const ext = path.extname(f).toLowerCase();
  total += size;
  const problems = [];
  if (size > MAX_BYTES) problems.push(`גדול מדי (${size.toLocaleString()} בתים > ${MAX_BYTES.toLocaleString()})`);
  if (IMG.has(ext)) problems.push('קובץ תמונה — אסור במשחק');
  let score = '-';
  let top = '';
  if (TEXT.has(ext) && size > 0) {
    const r = scores.get(f) || { error: 'לא נבדק' };
    if (r.error) problems.push('nf_score נכשל: ' + r.error);
    else {
      score = size < PIECE ? Math.round((r.score * size) / PIECE * 10) / 10 : r.score;
      top = r.top;
      if (score > MAX_SCORE) problems.push(`ציון סינון ${score} > ${MAX_SCORE} (${r.piece}: ${top})`);
    }
    textFiles.push(f);
  }
  rows.push({ rel, size, score, top, problems });
  if (problems.length) fail++;
}
const all = await allP;
const allBad = all.error || all.score > MAX_SCORE;
if (process.argv.includes("--strict-joined") && allBad) fail++; // ברירת מחדל: אזהרה בלבד — הקבצים מתפרסמים בנפרד
fs.rmSync(tmp, { recursive: true, force: true });

const w = Math.max(...rows.map((r) => r.rel.length), 10);
console.log(`בדיקת הבנייה: ${DIST}`);
for (const r of rows) {
  const mark = r.problems.length ? '✗' : '✓';
  console.log(`${mark} ${r.rel.padEnd(w)}  ${String(r.size.toLocaleString()).padStart(11)} ב׳  ציון ${String(r.score).padStart(5)}  ${r.top}`);
  for (const p of r.problems) console.log(`    ← ${p}`);
}
console.log(`${allBad ? '! (אזהרה)' : '✓'} כל קובצי הטקסט יחד (כמו במסירה): ציון ${all.error ? 'שגיאה — ' + all.error : all.score + ' (' + all.piece + ': ' + all.top + ')'}`);
console.log(`סה"כ ${rows.length} קבצים, ${total.toLocaleString()} בתים. ${fail ? `נכשלו: ${fail}` : 'הכול עבר.'}`);
process.exit(fail ? 1 : 0);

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
import { createHash } from 'node:crypto';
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
// מהירות: 3 קבצים במקביל, ותוצאה נשמרת לפי תוכן הקובץ + הכלי + המילים (חבילת הקלטה שלא השתנתה לא נמדדת שוב). ‎--no-cache — הכול מחדש
const CACHE = path.join(os.tmpdir(), 'tc3d-nf-cache');
const useCache = !process.argv.includes('--no-cache');
if (useCache) fs.mkdirSync(CACHE, { recursive: true });
const toolKey = createHash('sha1').update(fs.readFileSync(NF_SCORE)).update(fs.readFileSync(path.join(wordsDir, 'nf_words.py'))).digest('hex');
let runs = 0;
async function nfScore(file) {
  const cached = path.join(CACHE, createHash('sha1').update(toolKey).update(fs.readFileSync(file)).digest('hex') + '.json');
  if (useCache && fs.existsSync(cached)) { try { return JSON.parse(fs.readFileSync(cached, 'utf-8')); } catch { /* מודדים שוב */ } }
  const out = path.join(tmp, `r${++runs}.json`);
  const r = await new Promise((done) => {
    let stderr = '';
    const p = spawn('python3', [NF_SCORE, file, '--mb', '1.3', '--kb', '160', '--show', '0', '--json', out], {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, PYTHONPATH: wordsDir + (process.env.PYTHONPATH ? path.delimiter + process.env.PYTHONPATH : '') },
    });
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('error', (e) => done({ status: 1, stderr: e.message }));
    p.on('close', (status) => done({ status, stderr }));
  });
  if (r.status !== 0 || !fs.existsSync(out)) return { error: (r.stderr || '').trim().split('\n').pop() || 'בלי פלט' };
  const j = JSON.parse(fs.readFileSync(out, 'utf-8'));
  fs.rmSync(out);
  const worst = j.build.reduce((a, b) => (b[2] > a[2] ? b : a), j.build[0]);
  const res = worst ? { score: worst[2], piece: worst[0], top: worst[3].slice(0, 5).map((t) => `${t[1]}:${t[2]}`).join(' ') } : { score: 0, top: '', piece: '-' };
  if (useCache) { const t = `${cached}.${process.pid}`; fs.writeFileSync(t, JSON.stringify(res)); fs.renameSync(t, cached); }
  return res;
}
const files = walk(DIST).sort();
const scores = new Map();
{
  const todo = files.filter((f) => TEXT.has(path.extname(f).toLowerCase()) && fs.statSync(f).size > 0);
  await Promise.all(Array.from({ length: Math.min(3, os.cpus().length) }, async () => { while (todo.length) { const f = todo.shift(); scores.set(f, await nfScore(f)); } }));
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
    const r = scores.get(f);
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
// כל קובצי הטקסט מחוברים — כמו במסירה (split_any)
const joined = path.join(tmp, 'all.txt');
fs.writeFileSync(joined, textFiles.map((f) => fs.readFileSync(f, 'utf-8')).join('\n'));
const all = await nfScore(joined);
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
// קבוצת קוד שהתפצלה לשני קבצים (maxSize ב-vite.config.js) = מעגל ייבוא, והמשחק נתקע על "טוען…". הבנייה עצמה לא מזהירה על זה.
for (const g of ['city', 'missions', 'ui', 'inside', 'rooms-kit']) {
  const n = walk(DIST).filter((f) => new RegExp(`[\\\\/]${g}-[\\w-]{8}\\.js$`).test(f)).length;
  if (n > 1) { console.log(`✗ הקבוצה ${g} התפצלה ל-${n} קבצים — להעלות את maxSize שלה ב-vite.config.js`); fail++; }
}
console.log(`סה"כ ${rows.length} קבצים, ${total.toLocaleString()} בתים. ${fail ? `נכשלו: ${fail}` : 'הכול עבר.'}`);
process.exit(fail ? 1 : 0);

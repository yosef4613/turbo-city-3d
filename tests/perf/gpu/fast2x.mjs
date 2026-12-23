#!/usr/bin/env node
// high פי 2 יותר מהיר מ-v2.0.4 (r4-fast2x) — להריץ לפני כל גרסה, לבד על המכונה.
// node tests/perf/gpu/fast2x.mjs [--conds day] [--stops center,bay] [--goal] [--json f] [--shots dir]
//   התנאים של הבעלים: חלון 1536×864 ב-dpr 1.25 (‏1920×1080 ב-125%), כרטיס משולב (rweak=1), ‏high. ‏TC3D_DIST — בנייה אחרת.
//   הבסיס — fast2x_base.json: v2.0.4 (‏000acb1) באותו כלי ובאותם תנאים. ‏--save-base <dist> — מדידת בסיס מחדש.
// לכל אחד מ-24 המצבים (8 תחנות × יום/לילה/גשם):
//   זמן — הפריים השלם ב-SwiftShader (GPU בתוכנה), סנכרון אחד לפריים, מנורמל למהירות המכונה (cal). מגזים במחיר של קודקודים, ולא רואה
//   רוחב פס. עד 23.12.2026 זה היה סכום הקריאות (sum), שמנופח בתקורה לכל קריאה; המספרים הישנים לא בני השוואה לחדשים.
//   זיכרון — מ"ב לפריים שעוברים במאגרים (הערכה, hq.mjs). בכרטיס משולב זה חלק גדול מהזמן ב-high.
//   קריאות, משולשים.
// נכשל (exit 1) כשמצב חורג מהתקרה שלו (LIMIT) — כלומר איבדנו מהירות שכבר הושגה. ‏--goal: גם כשהוא מעל היעד (0.5).
// אלה לא מדידות של כרטיס אמיתי. האמת — ‏?gpuprobe&rq=high אצל הבעלים (docs/v2/fast2x.md).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const BASE = path.join(HERE, 'fast2x_base.json');
const GOAL = 0.5;
const CONDS = arg('--conds', 'day,night,rain').split(','), STOPS = arg('--stops', 'center,skytower,port,airport,bay,hills,mall_in,terminal_in').split(',');
const SIZE = arg('--size', '1536x864');

// כל תנאי — תהליך נפרד, אחד אחרי השני (במקביל המדידות מפריעות זו לזו)
function measure(dist, shots) {
  const out = {};
  for (const c of CONDS) {
    const f = path.join(os.tmpdir(), `fast2x_${process.pid}_${c}.json`);
    const a = [path.join(HERE, 'hq.mjs'), '--q', 'high', '--size', SIZE, '--dpr', '1.25', '--conds', c, '--stops', STOPS.join(','), '--params', 'rweak=1', '--json', f];
    if (shots) a.push('--shots', shots);
    const r = spawnSync(process.execPath, a, { env: { ...process.env, ...(dist ? { TC3D_DIST: dist } : {}) }, encoding: 'utf8', maxBuffer: 1 << 26 });
    if (!fs.existsSync(f)) { console.error((r.stdout || '').slice(-800), (r.stderr || '').slice(-800)); throw new Error('hq.mjs נכשל: ' + c); }
    const run = JSON.parse(fs.readFileSync(f, 'utf8')).runs[0]; fs.rmSync(f);
    if (run.errors.length) console.log('שגיאות בקונסול (' + c + '):', run.errors.join(' | '));
    for (const s of run.stops) out[s.id + '_' + c] = s.missing ? { missing: s.missing } : { t: Math.round((s.whole / s.cal) * 100) / 100, mb: Math.round(s.mem), calls: s.calls, tris: Math.round(s.tris / 1000) };
  }
  return out;
}

if (argv.includes('--save-base')) {
  const r = measure(path.resolve(arg('--save-base', '')), arg('--shots', null));
  const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : { states: {}, limit: {} };
  fs.writeFileSync(BASE, JSON.stringify({ version: 'v2.0.4 (000acb1)', size: SIZE, dpr: 1.25, metric: 'whole', states: { ...old.states, ...r }, limit: old.limit }, null, 1) + '\n');
  console.log('נשמר', Object.keys(r).length); process.exit(0);
}

const base = JSON.parse(fs.readFileSync(BASE, 'utf8'));
if (base.metric !== 'whole') { console.error('הבסיס נמדד בשיטה הישנה (סכום קריאות). למדוד מחדש: --save-base <dist של v2.0.4>'); process.exit(1); }
if (base.size !== SIZE) console.log(`⚠ הבסיס נמדד ב-${base.size}`);
const now = measure(process.env.TC3D_DIST || null, arg('--shots', null));
const NAME = { center: 'מרכז העסקים', skytower: 'מגדל הרקיע', port: 'הנמל', airport: 'שדה התעופה', bay: 'הטיילת', hills: 'הגבעות', mall_in: 'הקניון מבפנים', terminal_in: 'הטרמינל מבפנים' }, CN = { day: 'יום', night: 'לילה', rain: 'גשם' };
let bad = 0, met = 0, n = 0;
const rows = [];
console.log('| תחנה | תנאי | זמן v2.0.4 | זמן עכשיו | יחס | זיכרון (מ"ב) | יחס | קריאות | משולשים (אלף) | |\n|---|---|---|---|---|---|---|---|---|---|');
for (const c of CONDS) for (const id of STOPS) {
  const k = id + '_' + c, a = base.states[k], b = now[k];
  if (!a || !b || a.missing || b.missing) { console.log(`| ${NAME[id]} | ${CN[c]} | — חסר: ${(b && b.missing) || (a ? '' : 'אין בסיס')} |`); bad++; continue; }
  const rt = b.t / a.t, rm = b.mb / a.mb, lim = base.limit[k];
  n++; if (rt <= GOAL) met++;
  const over = (lim && rt > lim) || (argv.includes('--goal') && rt > GOAL);
  if (over) bad++;
  rows.push({ k, rt, rm, ...b });
  console.log(`| ${NAME[id]} | ${CN[c]} | ${a.t.toFixed(1)} | ${b.t.toFixed(1)} | ×${rt.toFixed(2)} | ${a.mb}→${b.mb} | ×${rm.toFixed(2)} | ${a.calls}→${b.calls} | ${a.tris}→${b.tris} | ${over ? '✗ מעל ×' + (lim || GOAL).toFixed(2) : '✓'} |`);
}
const avg = (f) => (rows.reduce((x, r) => x + f(r), 0) / Math.max(1, rows.length)).toFixed(2);
console.log(`\nממוצע: זמן ×${avg((r) => r.rt)}, זיכרון ×${avg((r) => r.rm)} · ביעד ×${GOAL} בזמן SwiftShader: ${met}/${n}`);
if (argv.includes('--save-limits')) { for (const r of rows) base.limit[r.k] = Math.round((r.rt * 1.1 + 0.01) * 100) / 100; fs.writeFileSync(BASE, JSON.stringify(base, null, 1) + '\n'); console.log('התקרות נשמרו (+10%)'); }
if (arg('--json', null)) fs.writeFileSync(arg('--json'), JSON.stringify({ base: base.states, now, rows }, null, 1));
console.log(bad ? `נכשל: ${bad} מצבים` : 'עבר');
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// מי יקר בתוך מערכת, מפרופיל של השער (מכונה 91), שתי בניות זו לצד זו:
//   TC3D_DIST=<בנייה בלי מזעור> node tests/perf/cpu_drive.mjs --q low --seg drive --sec 40 --nodraw --prof --us 200 --raw a.json
//   node tests/review/prof_tree.mjs <מערכת> a.json <בנייה א> [b.json <בנייה ב>] [--incl] [--frames 1800] [--n 30]
// 'city>update @ city/index.js' — רק מה שמתחת לפונקציה הזאת. בלי ‎--incl: זמן עצמי; עם: כולל הקריאות שמתחתיה (פונקציה שקוראת לעצמה נספרת פעם אחת). מיקרו-שניות לפריים.
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => (argv.includes(k) ? Number(argv[argv.indexOf(k) + 1]) : d);
const INCL = argv.includes('--incl'), FR = opt('--frames', 1800), N = opt('--n', 30), [sys, UNDER] = argv[0].split('>');
const files = argv.slice(1).filter((x, i, a) => !x.startsWith('--') && !(a[i - 1] || '').match(/^--(frames|n)$/));
const load = (pf, dist) => {
  const marks = new Map();
  for (const f of fs.readdirSync(path.join(dist, 'assets')).filter((x) => x.endsWith('.js') && !x.startsWith('pack_'))) {
    const m = []; fs.readFileSync(path.join(dist, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\s*\/\/(?:#region)? (?:\S*?\/)??((?:src|node_modules)\/\S+)/.exec(l); if (r) m.push([i, r[1]]); }); marks.set(f, m);
  }
  const src = (cf) => { const f = (cf.url || '').split('/').pop().split('?')[0]; let s = f || 'native'; for (const [i, p] of marks.get(f) || []) { if (i <= cf.lineNumber) s = p; else break; } return s.replace(/^src\/(systems\/)?/, '').replace(/^node_modules\/(three)\/.*/, '$1'); };
  const P = JSON.parse(fs.readFileSync(pf, 'utf8')), by = new Map(P.nodes.map((n) => [n.id, n])), self = new Map();
  P.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + P.timeDeltas[i]));
  for (const n of P.nodes) { n.k = n.callFrame.functionName.replace(/\$\d+$/, '') + ' @ ' + src(n.callFrame); for (const c of n.children || []) by.get(c).p = n; }
  const top = new RegExp('^(frame|update|beforeRender|onBeforeRender|scene\\.onBeforeRender|lm\\.frame) @ ' + sys + '/index\\.js$');
  const out = new Map(); let tot = 0;
  for (const [id, us] of self) {
    const ch = []; let hit = false;
    for (let n = by.get(id); n; n = n.p) { ch.push(n.k); if (sys === '*' ? n.k.startsWith('stepOnly') : top.test(n.k)) { hit = true; break; } }
    if (hit && UNDER) { const i = ch.lastIndexOf(UNDER); if (i < 0) hit = false; else ch.length = i + 1; }
    if (!hit) continue;
    tot += us; for (const k of INCL ? new Set(ch) : [ch[0]]) out.set(k, (out.get(k) || 0) + us);
  }
  return { out, tot };
};
const R = []; for (let i = 0; i < files.length; i += 2) R.push(load(files[i], files[i + 1]));
const f = (v) => ((v || 0) / FR).toFixed(1).padStart(8);
console.log(R.map((r) => f(r.tot)).join(''), ' סה"כ', sys);
const keys = new Set(R.flatMap((r) => [...r.out.keys()])), score = (k) => (R.length > 1 ? Math.max(...R.map((r) => r.out.get(k) || 0)) : R[0].out.get(k));
for (const k of [...keys].sort((a, b) => score(b) - score(a)).slice(0, N)) console.log(R.map((r) => f(r.out.get(k))).join(''), ' ' + k);

#!/usr/bin/env node
// מה מחזיק את הערימה החיה של JS אחרי הטעינה — לצורך איסוף גדול (MajorGC): כמה אובייקטים קטנים, אילו מערכי JS של
// מספרים (מועמדים ל-TypedArray), ותחת איזו שרשרת שדות הם יושבים.
// node tests/perf/gc_heap.mjs [--q low] [--keep file] [--parse-only] · ‏TC3D_DIST (רצוי בנייה בלי כיווץ — שמות המשתנים)
// השרשרת = הדרך הקצרה מהשורש (BFS), מקוצרת ל-6 חוליות; אינדקסים ומפתחות-מזהה מוחלפים ב-[] / *.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const Q = arg('--q', 'low'), KEEP = arg('--keep', null);
const FILE = KEEP || `/tmp/tc3d_gcheap_${process.pid}.heapsnapshot`;
if (!argv.includes('--parse-only')) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
  await page.goto(server.url + `?test&realidle&nosave&nomenu&rq=${Q}&tod=12&seed=3`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await page.evaluate(() => window.__TC3D.step(120));
  const cdp = await page.context().newCDPSession(page);
  const fd = fs.openSync(FILE, 'w');
  cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => fs.writeSync(fd, e.chunk));
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  fs.closeSync(fd);
  await browser.close(); await server.close();
}
// ---------- ניתוח (קריאה ישירה של הבתים — הקובץ גדול מדי ל-JSON.parse) ----------
const buf = fs.readFileSync(FILE);
const findKey = (key) => { const i = buf.indexOf(key); if (i < 0) throw new Error('לא נמצא ' + key); return i + key.length; };
const head = JSON.parse(buf.subarray(0, buf.indexOf('"nodes":')).toString('utf8').replace(/,\s*$/, '') + '}');
const meta = head.snapshot.meta;
const NF = meta.node_fields.length, EF = meta.edge_fields.length;
function readInts(start, count) {
  const a = new Uint32Array(count);
  let i = start, k = 0, v = 0, inNum = false;
  while (k < count) { const c = buf[i++]; if (c >= 48 && c <= 57) { v = v * 10 + (c - 48); inNum = true; } else if (inNum) { a[k++] = v; v = 0; inNum = false; } }
  return a;
}
const N = head.snapshot.node_count, E = head.snapshot.edge_count;
const nodes = readInts(findKey('"nodes":['), N * NF);
const edges = readInts(findKey('"edges":['), E * EF);
let sEnd = buf.length - 1; while (buf[sEnd] !== 93) sEnd--;
const strings = JSON.parse(buf.subarray(findKey('"strings":'), sEnd + 1).toString('utf8'));
const iT = meta.node_fields.indexOf('type'), iN = meta.node_fields.indexOf('name'), iS = meta.node_fields.indexOf('self_size'), iC = meta.node_fields.indexOf('edge_count');
const NT = meta.node_types[0], ET = meta.edge_types[0];
const type = (n) => NT[nodes[n * NF + iT]], name = (n) => strings[nodes[n * NF + iN]], size = (n) => nodes[n * NF + iS];
const first = new Uint32Array(N + 1);
for (let n = 0, e = 0; n < N; n++) { first[n] = e; e += nodes[n * NF + iC]; first[n + 1] = e; }
const eType = (e) => ET[edges[e * EF]], eTo = (e) => edges[e * EF + 2] / NF;
const eName = (e) => { const t = eType(e); return t === 'element' || t === 'hidden' ? edges[e * EF + 1] : strings[edges[e * EF + 1]]; };
// BFS מהשורש
const parent = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1);
const queue = new Int32Array(N); let qh = 0, qt = 1; parent[0] = 0;
while (qh < qt) {
  const n = queue[qh++];
  for (let e = first[n]; e < first[n + 1]; e++) {
    const t = eType(e); if (t === 'weak' || t === 'shortcut') continue;
    const to = eTo(e); if (parent[to] >= 0) continue;
    parent[to] = n; via[to] = e; queue[qt++] = to;
  }
}
const SKIP = new Set(['elements', 'properties', 'context', 'table']);
const memo = new Map();
function segOf(n) {
  const e = via[n]; const t = eType(e); const p = parent[n];
  if (t === 'element' || t === 'hidden') return '[]';
  const s = String(eName(e));
  if (t === 'internal') return SKIP.has(s) || /^\d+( |$|\/)/.test(s) ? (/^\d/.test(s) ? '[]' : '') : '<' + s.slice(0, 30) + '>';
  if (/^-?\d/.test(s) || /[_:#]\d/.test(s) || /^-?\d+[,|]-?\d+/.test(s)) return '.*';
  return (type(p) === 'synthetic' ? '' : '.') + s.slice(0, 30);
}
function pathOf(n) {
  const parts = []; let c = n;
  for (let d = 0; d < 40 && c > 0 && parts.length < 6; d++) { const s = segOf(c); if (s) parts.push(s); c = parent[c]; }
  return parts.reverse().join('');
}
const add = (m, k, sz, cnt = 1) => { let a = m.get(k); if (!a) m.set(k, (a = [0, 0, 0])); a[0] += sz; a[1] += cnt; a[2] = Math.max(a[2], sz); };
const buffers = new Map(), strPaths = new Map(), strSample = new Map(), strVals = new Map(), byType = new Map(), objPaths = new Map(), numArrays = new Map(), bigArrays = new Map(), heapNums = new Map(), shapes = new Map();
let total = 0;
for (let n = 0; n < N; n++) {
  const t = type(n), sz = size(n); total += sz;
  add(byType, t, sz);
  if (parent[n] < 0 || n === 0) continue;
  if (t === 'number') { add(heapNums, pathOf(n), sz); continue; }
  if (t === 'native' && sz > 16384) { add(buffers, pathOf(n).replace('<backing_store>', ''), sz); continue; }
  if (t === 'string') {
    const k = pathOf(n); add(strPaths, k, sz);
    let a = strSample.get(k); if (!a) strSample.set(k, (a = [])); if (a.length < 2) a.push(name(n).slice(0, 40).replace(/\n/g, ' '));
    add(strVals, name(n).length > 60 ? name(n).slice(0, 60) + '…' : name(n), sz); continue;
  }
  if (t !== 'object') continue;
  const nm = name(n);
  // המאגרים הפנימיים (elements/properties) שייכים לאובייקט
  let own = sz, elemSize = 0, objKids = 0, numKids = 0, numKidSize = 0; const props = [];
  for (let e = first[n]; e < first[n + 1]; e++) {
    const et = eType(e), to = eTo(e);
    if (et === 'internal') {
      const s = eName(e);
      if (s === 'elements' || s === 'properties') {
        own += size(to); if (s === 'elements') elemSize = size(to);
        for (let f = first[to]; f < first[to + 1]; f++) { if (eType(f) === 'weak') continue; const k = eTo(f), kt = type(k); if (kt === 'number') { numKids++; numKidSize += size(k); } else if (kt !== 'hidden') objKids++; }
      }
    } else if (et === 'element') { const kt = type(to); if (kt === 'number') { numKids++; numKidSize += size(to); } else objKids++; }
    else if (et === 'property' && eName(e) !== '__proto__') props.push(eName(e));
  }
  if (nm === 'Array') {
    const p = pathOf(n);
    if (elemSize >= 64 && objKids === 0) add(numArrays, p, own + numKidSize);
    else add(bigArrays, p, own);
  } else {
    add(objPaths, pathOf(n), own);
    add(shapes, `${nm} {${props.slice(0, 8).join(',')}}`, own);
  }
}
const MB = (v) => (v / 1048576).toFixed(2).padStart(7);
const show = (title, m, n = 25, by = 0) => {
  console.log('\n' + title);
  console.log('   מ"ב     כמות  הגדול(ק"ב)');
  for (const [k, v] of [...m].sort((a, b) => b[1][by] - a[1][by]).slice(0, n)) console.log(`${MB(v[0])} ${String(v[1]).padStart(8)} ${(v[2] / 1024).toFixed(1).padStart(10)}  ${k.slice(0, 170)}`);
};
const sum = (m) => [...m.values()].reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
console.log(`צילום ערימה (${Q}): ${N.toLocaleString()} צמתים, ${E.toLocaleString()} קשתות, ${MB(total)} מ"ב (כולל ArrayBuffer מחוץ לערימה)`);
show('לפי סוג צומת:', byType, 20);
const tail = (m) => { const o = new Map(); for (const [k, v] of m) { const t = k.split(/(?=\.)/).slice(-2).join(''); const a = o.get(t) || [0, 0, 0]; o.set(t, [a[0] + v[0], a[1] + v[1], Math.max(a[2], v[2])]); } return o; };
console.log(`\nמערכי JS של מספרים בלבד (מאגר ≥64 בתים): ${MB(sum(numArrays)[0])} מ"ב ב-${sum(numArrays)[1]} מערכים`);
show('מערכי מספרים — לפי שרשרת (מועמדים ל-TypedArray):', numArrays, 30);
show('שאר המערכים — לפי שרשרת (גודל עצמי):', bigArrays, 20);
show('מאגרים (ArrayBuffer מעל 16 ק"ב) — לפי שרשרת:', buffers, Number(arg('--buf', 40)));
show('אובייקטים — לפי שרשרת, לפי כמות:', objPaths, 30, 1);
show('אובייקטים — לפי צורה (בנאי {שדות}):', shapes, 30, 1);
show('מספרים מקופסים (HeapNumber) — לפי שרשרת:', heapNums, 15, 1);
show('אובייקטים — לפי שתי החוליות האחרונות:', tail(objPaths), 30, 1);
show('מספרים מקופסים — לפי שתי החוליות האחרונות:', tail(heapNums), 20, 1);
show('מחרוזות — לפי שרשרת:', strPaths, 20);
for (const [k] of [...strPaths].sort((a, b) => b[1][0] - a[1][0]).slice(0, 20)) console.log('   דוגמה', k.slice(-60), JSON.stringify(strSample.get(k)));
show('מחרוזות — ערכים שחוזרים (עותקים כפולים):', strVals, 15);
// תת־העץ (לפי ה-BFS): כמה צמתים שהאיסוף הגדול צריך לסמן ולהזיז יושבים מתחת לכל מחזיק
const cnt = new Float64Array(N), bytes = new Float64Array(N), big = new Int32Array(N).fill(-1);
for (let i = qt - 1; i > 0; i--) {
  const n = queue[i], t = type(n);
  if (t === 'object' || t === 'array' || t === 'number' || t === 'string' || t === 'closure') { cnt[n] += 1; bytes[n] += size(n); }
  const p = parent[n]; cnt[p] += cnt[n]; bytes[p] += bytes[n]; if (big[p] < 0 || cnt[n] > cnt[big[p]]) big[p] = n;
}
const full = (n) => { const parts = []; for (let c = n, d = 0; d < 60 && c > 0 && parts.length < 9; d++, c = parent[c]) { const s = segOf(c); if (s) parts.push(s); } return parts.reverse().join(''); };
const holders = [];
for (let n = 1; n < N; n++) if (cnt[n] >= 8000 && type(n) !== 'synthetic' && !(big[n] >= 0 && cnt[big[n]] > 0.8 * cnt[n])) holders.push(n);
console.log('\nמחזיקים לפי מספר הצמתים שמתחתם (תת־עץ; מקוננים זה בזה — לא לסכום):');
console.log('     צמתים    מ"ב  שרשרת');
for (const n of holders.sort((a, b) => cnt[b] - cnt[a]).slice(0, 60)) console.log(`${String(cnt[n]).padStart(10)} ${MB(bytes[n])}  ${type(n)}:${String(name(n)).slice(0, 24)}  ${full(n).slice(-150)}`);
if (!KEEP && !argv.includes('--parse-only')) fs.unlinkSync(FILE);

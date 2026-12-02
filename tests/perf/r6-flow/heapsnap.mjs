#!/usr/bin/env node
// כלי (r6-flow): מה מחזיק את זיכרון ה-JS — צילום ערימה (CDP HeapProfiler) אחרי הטעינה, וניתוח: הגודל העצמי לפי סוג
// ושם (Array, Object, (concatenated string)…), ולפי שם השדה שמחזיק (המאפיין/המשתנה בסגירה שדרכו האובייקט נגיש לראשונה).
// node tests/perf/r6-flow/heapsnap.mjs [--q low] [--keep file] · ‏TC3D_DIST. הצילום ~1 ג"ב בדיסק (/tmp), נמחק בסוף.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const Q = argv.includes('--q') ? argv[argv.indexOf('--q') + 1] : 'low';
const KEEP = argv.includes('--keep') ? argv[argv.indexOf('--keep') + 1] : null;
const FILE = KEEP || `/tmp/tc3d_heap_${process.pid}.heapsnapshot`;
if (!argv.includes('--parse-only')) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.goto(server.url + `?test&rq=${Q}&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  await page.evaluate(() => window.__TC3D.step(120));
  const cdp = await page.context().newCDPSession(page);
  const out = fs.createWriteStream(FILE);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => out.write(e.chunk));
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
  await new Promise((r) => out.end(r));
  await browser.close(); await server.close();
}
// ---------- ניתוח (קריאה ישירה של הבתים — הקובץ גדול מדי ל-JSON.parse) ----------
const buf = fs.readFileSync(FILE);
const findKey = (key, from = 0) => { const i = buf.indexOf(key, from); if (i < 0) throw new Error('לא נמצא ' + key); return i + key.length; };
const metaEnd = buf.indexOf('"nodes":');
const head = JSON.parse(buf.subarray(0, metaEnd).toString('utf8').replace(/,\s*$/, '') + '}');
const meta = head.snapshot.meta;
const NF = meta.node_fields.length, EF = meta.edge_fields.length;
const nodeTypes = meta.node_types[0], edgeTypes = meta.edge_types[0];
function readInts(start, count) {
  const a = new Float64Array(count);
  let i = start, k = 0, v = 0, inNum = false;
  while (k < count) {
    const c = buf[i++];
    if (c >= 48 && c <= 57) { v = v * 10 + (c - 48); inNum = true; } else if (inNum) { a[k++] = v; v = 0; inNum = false; }
  }
  return [a, i];
}
const nodeCount = head.snapshot.node_count, edgeCount = head.snapshot.edge_count;
const [nodes] = readInts(findKey('"nodes":['), nodeCount * NF);
const [edges] = readInts(findKey('"edges":['), edgeCount * EF);
// strings: מערך JSON בסוף
const sStart = findKey('"strings":') ;
let sEnd = buf.length - 1; while (buf[sEnd] !== 93) sEnd--; // ']'
const strings = JSON.parse(buf.subarray(sStart, sEnd + 1).toString('utf8'));
const fT = meta.node_fields.indexOf('type'), fN = meta.node_fields.indexOf('name'), fS = meta.node_fields.indexOf('self_size'), fE = meta.node_fields.indexOf('edge_count');
const eT = meta.edge_fields.indexOf('type'), eN = meta.edge_fields.indexOf('name_or_index'), eTo = meta.edge_fields.indexOf('to_node');
let total = 0;
const byType = new Map();
for (let n = 0; n < nodeCount; n++) {
  const o = n * NF, t = nodeTypes[nodes[o + fT]], name = t === 'string' || t === 'concatenated string' || t === 'sliced string' ? '' : strings[nodes[o + fN]];
  const sz = nodes[o + fS]; total += sz;
  const k = `${t}:${String(name).slice(0, 40)}`;
  byType.set(k, (byType.get(k) || 0) + sz);
}
// "מי מחזיק": לכל צומת — שם הקשת הראשונה שמגיעה אליו (מאפיין / משתנה בסגירה / איבר); מצטבר לפי שם הקשת + סוג המחזיק
const firstIn = new Int32Array(nodeCount).fill(-1), firstFrom = new Int32Array(nodeCount).fill(-1);
for (let n = 0, e = 0; n < nodeCount; n++) {
  const ec = nodes[n * NF + fE];
  for (let j = 0; j < ec; j++, e++) {
    const to = edges[e * EF + eTo] / NF, et = edgeTypes[edges[e * EF + eT]];
    if (et === 'weak' || et === 'shortcut') continue;
    if (firstIn[to] < 0) { firstIn[to] = e; firstFrom[to] = n; }
  }
}
// גודל "מורחב": האובייקט + המערכים/המאגרים שהוא מחזיק ישירות (רמה אחת) — לזהות מבני נתונים גדולים
const byHolder = new Map();
for (let n = 0; n < nodeCount; n++) {
  const e = firstIn[n]; if (e < 0) continue;
  const et = edgeTypes[edges[e * EF + eT]], nameIdx = edges[e * EF + eN];
  const ename = et === 'element' || et === 'hidden' ? '[]' : strings[nameIdx];
  const from = firstFrom[n], fromT = nodeTypes[nodes[from * NF + fT]], fromName = strings[nodes[from * NF + fN]];
  const k = `${String(fromName).slice(0, 30)}(${fromT}).${String(ename).slice(0, 30)}`;
  byHolder.set(k, (byHolder.get(k) || 0) + nodes[n * NF + fS]);
}
// מאגרי ArrayBuffer גדולים (רוב הזיכרון — מערכים של גאומטריה): השרשרת של הקשתות הראשונות כלפי מעלה, עד אובייקט עם
// שדה name (רשת / קבוצה של three) — כדי לדעת למי שייך. מצטבר לפי "שם הבעלים / השרשרת המקוצרת"
const edgeStart = new Float64Array(nodeCount + 1);
for (let n = 0, e = 0; n < nodeCount; n++) { edgeStart[n] = e; e += nodes[n * NF + fE]; }
edgeStart[nodeCount] = edgeCount;
function propName(n) {
  for (let e = edgeStart[n]; e < edgeStart[n + 1]; e++) {
    const et = edgeTypes[edges[e * EF + eT]];
    if (et !== 'property') continue;
    if (strings[edges[e * EF + eN]] !== 'name') continue;
    const to = edges[e * EF + eTo] / NF;
    const tt = nodeTypes[nodes[to * NF + fT]];
    if (tt === 'string' || tt === 'concatenated string' || tt === 'sliced string') return strings[nodes[to * NF + fN]];
  }
  return null;
}
const byOwner = new Map();
for (let n = 0; n < nodeCount; n++) {
  if (nodeTypes[nodes[n * NF + fT]] !== 'native' || strings[nodes[n * NF + fN]] !== 'system / JSArrayBufferData') continue;
  const sz = nodes[n * NF + fS];
  if (sz < 4096) continue;
  let cur = n, chain = [], owner = null;
  for (let d = 0; d < 14 && cur >= 0; d++) {
    const e = firstIn[cur]; if (e < 0) break;
    const et = edgeTypes[edges[e * EF + eT]];
    const en = et === 'element' || et === 'hidden' ? '[]' : String(strings[edges[e * EF + eN]]);
    chain.push(en);
    cur = firstFrom[cur];
    const nm = propName(cur);
    if (nm) { owner = `${strings[nodes[cur * NF + fN]]} "${nm}"`; break; }
  }
  const k = `${owner || '?'} ← ${chain.slice(0, 6).reverse().join('.')}`;
  const a = byOwner.get(k) || [0, 0];
  a[0] += sz; a[1]++;
  byOwner.set(k, a);
}
const MB = (v) => (v / 1048576).toFixed(1).padStart(7);
console.log(`צילום ערימה: ${nodeCount.toLocaleString()} צמתים, סה"כ ${MB(total)} מ"ב (${Q})`);
console.log('\nלפי סוג ושם (גודל עצמי):');
for (const [k, v] of [...byType].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(MB(v), k);
console.log('\nלפי המחזיק (מחזיק.שדה — הקשת הראשונה):');
for (const [k, v] of [...byHolder].sort((a, b) => b[1] - a[1]).slice(0, 35)) console.log(MB(v), k);
console.log('\nמאגרי ArrayBuffer (≥4 ק"ב) לפי הבעלים (אובייקט עם name ← השרשרת):');
for (const [k, v] of [...byOwner].sort((a, b) => b[1][0] - a[1][0]).slice(0, 40)) console.log(MB(v[0]), `×${v[1]}`.padStart(6), k.slice(0, 150));
if (!KEEP) fs.unlinkSync(FILE);

#!/usr/bin/env node
// מי מחזיק את הזיכרון: node --max-old-space-size=8000 tests/review/heap_by.mjs <קובץ.heapsnapshot> [כמה]
// קורא תמונת זיכרון גדולה (מעל 512 מ"ב) בלי JSON.parse, ומסכם: לפי סוג, ומערכי נתונים לפי המחזיק שלהם (הדרך הקצרה מהשורש).
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]), TOP = Number(process.argv[3] || 60);
const find = (s, from = 0) => buf.indexOf(s, from);
const metaEnd = find('"nodes":['), meta = JSON.parse(buf.subarray(0, metaEnd).toString().replace(/,\s*$/, '') + '}').snapshot.meta;
function ints(key, from) { let i = find('"' + key + '":[', from) + key.length + 4; const out = []; let n = 0, on = false, neg = false; for (; ; i++) { const c = buf[i]; if (c >= 48 && c <= 57) { n = n * 10 + c - 48; on = true; } else if (c === 45) neg = true; else { if (on) { out.push(neg ? -n : n); n = 0; on = false; neg = false; } if (c === 93) break; } } return [out, i]; }
const [N, a] = ints('nodes', metaEnd - 2), [E, b] = ints('edges', a);
const strings = []; { let i = find('"strings":[', b) + 11; for (;;) { while (buf[i] !== 34 && buf[i] !== 93) i++; if (buf[i] === 93) break; let j = i + 1; while (buf[j] !== 34) j += buf[j] === 92 ? 2 : 1; const raw = buf.subarray(i, Math.min(j + 1, i + 400)); try { strings.push(j - i < 398 ? JSON.parse(raw.toString()) : raw.toString().slice(0, 80)); } catch { strings.push('?'); } i = j + 1; } }
const nf = meta.node_fields, NF = nf.length, iT = nf.indexOf('type'), iN = nf.indexOf('name'), iS = nf.indexOf('self_size'), iC = nf.indexOf('edge_count');
const ef = meta.edge_fields, EF = ef.length, eT = ef.indexOf('type'), eN = ef.indexOf('name_or_index'), eTo = ef.indexOf('to_node'), nt = meta.node_types[iT], et = meta.edge_types[eT];
const cnt = N.length / NF, first = new Uint32Array(cnt + 1); for (let i = 0, e = 0; i < cnt; i++) { first[i] = e; e += N[i * NF + iC]; first[i + 1] = e; }
const par = new Int32Array(cnt).fill(-1), pe = new Int32Array(cnt).fill(-1), q = new Int32Array(cnt); let h = 0, t = 0; q[t++] = 0; par[0] = 0;
const weak = et.indexOf('weak'); while (h < t) { const i = q[h++]; for (let e = first[i]; e < first[i + 1]; e++) { if (E[e * EF + eT] === weak) continue; const to = E[e * EF + eTo] / NF; if (par[to] < 0) { par[to] = i; pe[to] = e; q[t++] = to; } } }
const nameOf = (i) => strings[N[i * NF + iN]], label = (e) => { const ty = et[E[e * EF + eT]]; return ty === 'element' || ty === 'hidden' ? '[]' : strings[E[e * EF + eN]]; };
const path = (i, n = 9) => { const o = []; for (let k = 0; k < n && i > 0; k++) { o.push(label(pe[i]) + (k < 6 ? ':' + String(nameOf(i)).slice(0, 26) : '')); i = par[i]; } return o.join(' < ').replace(/\d{2,}/g, '#'); };
const T = new Map(), P = new Map(), C = new Map(); let total = 0; const add = (m, k, v) => { const x = m.get(k) || [0, 0]; x[0] += v; x[1]++; m.set(k, x); };
for (let i = 0; i < cnt; i++) { const s = N[i * NF + iS], ty = nt[N[i * NF + iT]]; total += s; add(T, ty, s); if (s > 20000) add(P, path(i), s); if (ty === 'object') add(C, String(nameOf(i)).slice(0, 40), s); else if (ty === 'code' || ty === 'string') add(C, '(' + ty + ')', s); }
const show = (h, m, n) => { console.log(h); for (const [k, [v, c]] of [...m].sort((x, y) => y[1][0] - x[1][0]).slice(0, n)) console.log(`  ${(v / 1048576).toFixed(1)} מ"ב ×${c} ${k}`); };
console.log(`סה"כ ${(total / 1048576).toFixed(0)} מ"ב, ${cnt} צמתים`); show('לפי סוג', T, 14); show('עצמים קטנים לפי בנאי', C, 15); show('גדולים (מעל 20 ק"ב) לפי מחזיק', P, TOP);

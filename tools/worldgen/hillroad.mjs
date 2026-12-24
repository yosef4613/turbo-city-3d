#!/usr/bin/env node
// דרך הגבעה (r5-player-fix): מפיק את src/shared/hillroad.js — ציר הדרך כל 4 מ' והגובה המתוכנן שלה.
// קודם הכביש שכב על הגבעה כמו שהיא: שיפוע צד עד 49%, ועלייה וירידה עד 46%. terrain.js מיישר לפי הטבלה רצועה של 15 מ'
// סביב הציר, וממזג אותה לגבעה עד 22 מ' ממנו.
// הפרופיל: הקרוב ביותר לגבעה (ריבועים פחותים) ששיפועו עד G ועקמומיותו עד K; בשני הקצוות — הגובה הקיים.
// שימוש: node tools/worldgen/hillroad.mjs   (להריץ שוב אם serpentine() או הגבעות משתנים)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/shared/hillroad.js');
// שלב 1 (בלי ארגומנט): הדרך עצמה. שלב 2 (--side, תהליך נפרד): הרחובות הצדדיים, מעל הדרך המיושרת
const SIDE_PASS = process.argv.includes('--side');
if (!SIDE_PASS) fs.writeFileSync(OUT, 'export const HILL_STEP = 4;\nexport const HILL_ROAD = [];\nexport const HILL_SIDE = [];\n');
const { heightAt, setHillRoad } = await import('../../src/shared/terrain.js');
const { HILL_ROAD } = await import('../../src/shared/hillroad.js');
setHillRoad(false); // הגבעה הטבעית

const DS = 4, NAME = 'דרך הגבעה';
const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json')));
// הקטעים של הדרך — מסלול אחד, מהצומת עם כביש הטבעת ועד הקצה למעלה
const edges = w.roads.edges.filter((e) => e.name === NAME), ends = new Map();
for (const e of edges) for (const n of [e.a, e.b]) ends.set(n, (ends.get(n) || 0) + 1);
let at = [...ends].filter(([, c]) => c === 1).map(([n]) => n).sort((a, b) => heightAt(w.roads.nodes[a].x, w.roads.nodes[a].z) - heightAt(w.roads.nodes[b].x, w.roads.nodes[b].z))[0];
const left = new Set(edges), P = [];
while (left.size) {
  const e = [...left].find((q) => q.a === at || q.b === at);
  if (!e) throw new Error('הדרך לא רציפה');
  left.delete(e);
  for (const p of e.a === at ? e.pts : e.pts.slice().reverse()) if (!P.length || Math.hypot(P.at(-1)[0] - p[0], P.at(-1)[1] - p[1]) > 0.5) P.push(p);
  at = e.a === at ? e.b : e.a;
}
const sample = (P, from = 0, to = Infinity) => {
  const q = []; let s = 0, next = from;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next < s + l && next <= to; next += DS) q.push([a[0] + ((b[0] - a[0]) * (next - s)) / l, a[1] + ((b[1] - a[1]) * (next - s)) / l]);
    s += l;
  }
  return q;
};
const len = (P) => P.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
const R2 = (v) => Math.round(v * 100) / 100;
const rowsOf = (flat) => { const rows = []; for (let i = 0; i < flat.length; i += 24) rows.push('  ' + flat.slice(i, i + 24).join(', ') + ','); return rows.join('\n'); };

// ADMM: min |y − T|² , |Δy| ≤ G·DS , |Δ²y| ≤ K·DS² (מטריצת פסים, LDLᵀ)
// W — משקל לכל נקודה (גבוה ליד צמתים: שם הדרך נצמדת לגבעה, כדי שהרחוב שיוצא ממנה לא יהיה תלול)
function solve(T, G, K, W = T.map(() => 1)) {
  const n = T.length, r1 = 5, r2 = 400, FIX = 1e6, fix = [0, 1, n - 2, n - 1], B = Array.from({ length: n }, (_, i) => [W[i], 0, 0]);
  const add = (i, j, v) => { B[Math.min(i, j)][Math.abs(i - j)] += v; };
  for (let i = 0; i + 1 < n; i++) { add(i, i, r1); add(i + 1, i + 1, r1); add(i, i + 1, -r1); }
  const c = [1, -2, 1];
  for (let i = 1; i + 1 < n; i++) for (let a = 0; a < 3; a++) for (let b = a; b < 3; b++) add(i - 1 + a, i - 1 + b, r2 * c[a] * c[b]);
  for (const i of fix) B[i][0] += FIX;
  const L = B.map((r) => r.slice()), D = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let d = B[i][0];
    for (let k = 1; k <= 2; k++) if (i >= k) d -= L[i - k][k] ** 2 * D[i - k];
    D[i] = d;
    for (let k = 1; k <= 2; k++) L[i][k] = (B[i][k] - (k === 1 && i ? L[i - 1][1] * L[i - 1][2] * D[i - 1] : 0)) / d;
  }
  const back = (x) => {
    for (let i = 0; i < n; i++) for (let k = 1; k <= 2; k++) if (i >= k) x[i] -= L[i - k][k] * x[i - k];
    for (let i = 0; i < n; i++) x[i] /= D[i];
    for (let i = n - 1; i >= 0; i--) for (let k = 1; k <= 2; k++) if (i + k < n) x[i] -= L[i][k] * x[i + k];
    return x;
  };
  const cl = (v, m) => Math.max(-m, Math.min(m, v)), z1 = new Float64Array(n), u1 = new Float64Array(n), z2 = new Float64Array(n), u2 = new Float64Array(n);
  let x = T.slice();
  for (let it = 0; it < 8000; it++) {
    const b = T.map((v, i) => v * W[i]);
    for (let i = 0; i + 1 < n; i++) { const v = r1 * (z1[i] - u1[i]); b[i + 1] += v; b[i] -= v; }
    for (let i = 1; i + 1 < n; i++) { const v = r2 * (z2[i] - u2[i]); b[i - 1] += v; b[i] -= 2 * v; b[i + 1] += v; }
    for (const i of fix) b[i] += FIX * T[i];
    x = back(b);
    for (let i = 0; i + 1 < n; i++) { const d = x[i + 1] - x[i]; z1[i] = cl(d + u1[i], G * DS); u1[i] += d - z1[i]; }
    for (let i = 1; i + 1 < n; i++) { const d = x[i - 1] - 2 * x[i] + x[i + 1]; z2[i] = cl(d + u2[i], (K.length ? K[i] : K) * DS * DS); u2[i] += d - z2[i]; }
  }
  return x;
}
const report = (name, q, T, y) => { const d = y.map((v, i) => v - T[i]), gr = y.slice(1).map((v, i) => Math.abs(v - y[i]) / DS); console.log(`${name}: ${q.length * DS} מ' · שיפוע עד ${(Math.max(...gr) * 100).toFixed(1)}% · מילוי עד ${Math.max(...d).toFixed(1)} מ', חציבה עד ${(-Math.min(...d)).toFixed(1)} מ'`); };
if (!SIDE_PASS) {
  // 36 המטרים הראשונים שייכים לצומת עם כביש הטבעת: הכביש המהיר לא זז
  const q = sample(P, 36), n = q.length, T = q.map((p) => heightAt(p[0], p[1]));
  const nodes = w.roads.nodes.filter((_, i) => ends.get(i) > 0), W = q.map((p) => (nodes.some((m) => Math.hypot(m.x - p[0], m.z - p[1]) < 10) ? (Math.hypot(p[0] - 3318, p[1] - 859) < 10 ? 80 : 12) : 1));
  const y = solve(T, 0.18, 0.007, W);
  // טווח המעבר לגבעה: 22 מ', ועד 30 ליד סוללה גבוהה (העמק הקטן בשורה הרביעית)
  const need = y.map((v, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return Math.max(...[-14, 14].map((s) => v - heightAt(q[i][0] + nx * s, q[i][1] + nz * s))); });
  const reach = need.map((_, i) => { let m = 0; for (let k = -12; k <= 12; k++) { const j = i + k; m += j >= 0 && j < n ? Math.max(22, Math.min(30, 22 + (need[j] - 5) * 1.6)) : 22; } return m / 25; });
  fs.writeFileSync(OUT, `// נוצר על ידי tools/worldgen/hillroad.mjs — לא לערוך ביד.
// ציר "דרך הגבעה" והגובה המתוכנן שלה: x, z, y, טווח המעבר, בכל ${DS} מ' (${n} נקודות). terrain.js מיישר את הגבעה לפיו.
export const HILL_STEP = ${DS};
export const HILL_ROAD = [
${rowsOf(q.flatMap((p, i) => [R2(p[0]), R2(p[1]), R2(y[i]), Math.round(reach[i] * 10) / 10]))}
];
export const HILL_SIDE = [];
`);
  report(NAME, q, T, y);
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--side'], { stdio: 'inherit' });
  process.exit(r.status);
}
// ---------- הרחובות שיוצאים מהדרך ----------
// העננים + הפסגה (מחברים שתי שורות של הדרך), ותחילת דרך הרכס. מתחילים בשפת הדרך, בגובה שלה
const E = (id) => w.roads.edges.find((e) => e.id === id).pts;
const SIDES = [
  // ליד בית השכן (z 812–850, src/shared/homesite.js) הרחוב נשאר בגובה הטבעי מול הכניסה לחניה, והרצועה צרה ולא נוגעת במגרש. המחיר: עד 38% בירידה אל הדרך (היו 38%)
  { name: 'העננים והפסגה', pts: [...E(664), ...E(667).slice().reverse().slice(1)], both: true, from: 4.5, flat: 4.5, reach: 14, end: 6, G: 0.38, K: (z) => (z > 836 ? 0.035 : z > 810 ? 0.045 : 0.03), w: (z) => (z > 811 && z < 822 ? 400 : 1), r: (z) => (z > 850 ? 14 : z > 831 ? 9 : z > 827 ? 7 : z > 823 ? 4 : z > 811 ? 2.5 : z > 807 ? 6 : z > 803 ? 9 : 14) },
  { name: 'דרך הרכס', pts: E(293), to: 128, flat: 7, reach: 20, end: 13, G: 0.24 },
];
const out = [];
for (const s of SIDES) {
  const L = len(s.pts), a0 = s.from || 7.5, q = sample(s.pts, a0, s.both ? L - a0 : s.to), n = q.length, T = q.map((p) => heightAt(p[0], p[1]));
  setHillRoad(1);
  for (const i of s.both ? [0, 1, n - 2, n - 1] : [0, 1]) T[i] = heightAt(q[i][0], q[i][1]);
  setHillRoad(false);
  const y = solve(T, s.G, s.K ? q.map((p) => s.K(p[1])) : 0.012, q.map((p) => (s.w ? s.w(p[1]) : 1)));
  report(s.name, q, T, y);
  out.push(`  { flat: ${s.flat}, max: ${s.reach}, end: ${s.end}, data: [ // ${s.name}\n${rowsOf(q.flatMap((p, i) => [R2(p[0]), R2(p[1]), R2(y[i]), s.r ? s.r(p[1]) : s.reach]))}\n  ] },`);
}
fs.writeFileSync(OUT, fs.readFileSync(OUT, 'utf8').replace(/export const HILL_SIDE[^]*$/, `// הרחובות שיוצאים מהדרך: אותה טבלה, מעל הדרך המיושרת\nexport const HILL_SIDE = [\n${out.join('\n')}\n];\n`));

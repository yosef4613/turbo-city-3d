// כתיבת העולם לקבצים ≤ 1.3 מ"ב: world.json (הראשי) + world_1.json … (חלקים של מערכים גדולים)
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 1_150_000; // מרווח ביטחון מתחת ל-1.3 מ"ב
const BIG = ['buildings', 'blocks', 'props.trees', 'props.lamps', 'props.parked', 'roads.edges'];
const getP = (o, p) => p.split('.').reduce((a, k) => a && a[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]] ??= {}; a[ks[ks.length - 1]] = v; };

export function writeWorld(world, dir, log) {
  for (const f of readdirSync(dir)) if (/^world(_\d+)?\.json$/.test(f)) unlinkSync(join(dir, f));
  const main = structuredClone(world);
  const moved = [];
  // מוציאים מערכים גדולים מהקובץ הראשי לפי הצורך
  for (const p of BIG) {
    const size = Buffer.byteLength(JSON.stringify(main));
    if (size <= LIMIT * 0.85 && p === 'roads.edges') break;
    const arr = getP(main, p);
    if (!Array.isArray(arr) || !arr.length) continue;
    moved.push([p, arr]); setP(main, p, []);
  }
  const parts = []; let cur = null, curSize = 0;
  const flush = () => { if (cur) parts.push(cur); cur = null; curSize = 0; };
  for (const [p, arr] of moved) {
    for (const item of arr) {
      const s = JSON.stringify(item); const b = Buffer.byteLength(s) + 1;
      if (!cur || curSize + b > LIMIT) { flush(); cur = { data: {} }; curSize = 200; }
      let a = getP(cur.data, p); if (!a) { a = []; setP(cur.data, p, a); curSize += p.length + 6; }
      a.push(item); curSize += b;
    }
  }
  flush();
  main.parts = parts.map((_, i) => `world_${i + 1}.json`);
  main.partRule = 'כל קובץ חלק: {part, of, data}. כל מערך ב-data מצורף (concat) למערך באותו נתיב בקובץ הראשי.';
  const files = [];
  const write = (name, obj) => { const s = JSON.stringify(obj); writeFileSync(join(dir, name), s); files.push({ name, bytes: Buffer.byteLength(s) }); };
  write('world.json', main);
  parts.forEach((p, i) => write(`world_${i + 1}.json`, { part: i + 1, of: parts.length, data: p.data }));
  for (const f of files) if (f.bytes > 1_300_000) throw new Error(`${f.name} גדול מדי: ${f.bytes}`);
  return files;
}

#!/usr/bin/env node
// מוסיף ל-data/voices/QUEUE.json כל שורה מדוברת מנתוני המשחק שעוד אין לה הקלטה ואינה בתור (status: todo).
// הקול והסגנון — לפי שאר השורות של אותה דמות. שורות קיימות לא משתנות. שימוש: node tools/voices_queue.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const FILES = [1, 2, 3, 4, 5, 6].map((n) => [`data/story/missions_ch${n}.json`, n + 1 - (n === 1 ? 1 : 0)])
  .concat([['data/story/missions_growth.json', 8], ['data/story/side.json', 8], ['data/jobs/gigs.json', 8], ['data/jobs/delivery.json', 8], ['data/story/companion.json', 9], ['data/story/crew_chatter.json', 9]]);
const qPath = path.join(ROOT, 'data/voices/QUEUE.json');
const Q = read('data/voices/QUEUE.json'), index = read('data/voices/index.json');
const have = new Set(Q.queue.map((q) => q.key)), look = {};
for (const q of Q.queue) { const L = (look[q.char] ??= {}); const k = JSON.stringify([q.voice, q.style]); L[k] = (L[k] || 0) + 1; }
const added = [];
const walk = (o, src, prio) => {
  if (Array.isArray(o)) return o.forEach((x) => walk(x, src, prio));
  if (!o || typeof o !== 'object') return;
  if (o.id && o.char && typeof o.text === 'string' && !have.has(o.id) && !index[o.id] && !o.silent) {
    const best = Object.entries(look[o.char] || {}).sort((a, b) => b[1] - a[1])[0];
    if (!best) throw new Error(`אין קול לדמות ${o.char} (${o.id})`);
    const [voice, style] = JSON.parse(best[0]);
    have.add(o.id);
    added.push({ key: o.id, char: o.char, voice, style, text: o.voiceText || o.text, status: 'todo', prio, src, ...(o.note ? { note: o.note } : {}) });
  }
  for (const v of Object.values(o)) walk(v, src, prio);
};
for (const [f, prio] of FILES) walk(read(f), f, prio);
for (const a of added) console.log(`+ ${a.key} ${a.char}: ${a.text}`);
console.log(`${added.length} שורות חדשות לתור`);
if (added.length && !process.argv.includes('--dry')) {
  const raw = fs.readFileSync(qPath, 'utf8'), end = raw.lastIndexOf('\n]');
  Q.queue.push(...added);
  const by = {}; for (const q of Q.queue) by[q.char] = (by[q.char] || 0) + 1;
  let out = raw.slice(0, end) + ',\n' + added.map((a) => '  ' + JSON.stringify(a)).join(',\n') + raw.slice(end);
  out = out.replace(/"total": \d+/, `"total": ${Q.queue.length}`).replace(/"byChar": \{[^}]*\}/, '"byChar": ' + JSON.stringify(by));
  const chk = JSON.parse(out); if (chk.queue.length !== Q.queue.length) throw new Error('הכתיבה לא תקינה');
  fs.writeFileSync(qPath, out);
}

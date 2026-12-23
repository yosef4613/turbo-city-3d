#!/usr/bin/env node
// אורך כל ההקלטות: data/voices/durations.json — מפתח ← שניות. בלי תלות חיצונית.
// ההקלטות הן Ogg Opus בתוך החבילות (data/voices/pack_NNN.js, מפוענחות ב-decode.js). האורך: ה-granule position של הדף האחרון,
// פחות ה-pre-skip שבכותרת OpusHead, חלקי 48,000 (ב-Opus השעון תמיד 48kHz).
// שימוש: node tools/voices_durations.mjs          — מייצר את הקובץ (להריץ אחרי כל הקלטה חדשה)
//        node tools/voices_durations.mjs --check  — רק בודק שהקובץ מעודכן (יציאה 1 — לא)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeVoice } from '../data/voices/decode.js';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'voices');
const OUT = path.join(DIR, 'durations.json');

export function oggOpusSeconds(ab) {
  const b = new Uint8Array(ab), dv = new DataView(ab);
  let pos = 0, last = -1, skip = -1;
  while (pos + 27 <= b.length) {
    if (dv.getUint32(pos) !== 0x4f676753) throw new Error('אין OggS בבית ' + pos);
    const gp = dv.getBigInt64(pos + 6, true); // ‎-1 — אין חבילה שנגמרת בדף הזה
    const segs = b[pos + 26];
    let body = 0;
    for (let i = 0; i < segs; i++) body += b[pos + 27 + i];
    const data = pos + 27 + segs;
    if (skip < 0) {
      if (dv.getUint32(data) !== 0x4f707573 || dv.getUint32(data + 4) !== 0x48656164) throw new Error('אין OpusHead');
      skip = dv.getUint16(data + 10, true);
    } else if (gp >= 0n) last = Number(gp);
    pos = data + body;
  }
  if (last <= 0) throw new Error('אין granule position');
  return (last - skip) / 48000;
}

async function main() {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
  const packs = new Map();
  const out = {}, bad = [];
  for (const [key, file] of Object.entries(index)) {
    try {
      if (!packs.has(file)) packs.set(file, (await import(pathToFileURL(path.join(DIR, file)))).default);
      const s = packs.get(file)[key];
      if (!s) throw new Error('אין בחבילה ' + file);
      const sec = oggOpusSeconds(decodeVoice(s));
      if (!(sec > 0.1)) throw new Error('אורך לא סביר: ' + sec);
      out[key] = Math.round(sec * 100) / 100;
    } catch (e) { bad.push(key + ': ' + e.message); }
  }
  for (const x of bad) console.error('✗ ' + x);
  const text = '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ': ' + v).join(',\n') + '\n}\n';
  const v = Object.values(out);
  console.log(`${v.length} הקלטות מתוך ${Object.keys(index).length}, ${(v.reduce((a, x) => a + x, 0) / 60).toFixed(1)} דקות`);
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text;
    console.log(same ? '✓ durations.json מעודכן' : '✗ durations.json לא מעודכן — להריץ node tools/voices_durations.mjs');
    if (!same) process.exitCode = 1;
  } else fs.writeFileSync(OUT, text);
  if (bad.length) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

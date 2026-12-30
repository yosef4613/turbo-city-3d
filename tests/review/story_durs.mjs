// אורך אמיתי (שניות) של כל הקלטת סיפור, מתוך החבילות: Ogg, מיקום הדגימה האחרון / 48000.
// שימוש: node tests/review/story_durs.mjs <out.json> [שורש המאגר]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const V = path.join(ROOT, 'data/voices');
const { decodeVoice } = await import(pathToFileURL(path.join(V, 'decode.js')));
const idx = JSON.parse(fs.readFileSync(path.join(V, 'index.json'), 'utf8')), packs = {}, out = {};
for (const [k, p] of Object.entries(idx)) {
  if (!/^(m\d\d|[gh]\d|comp|crew)/.test(k)) continue;
  packs[p] ||= (await import(pathToFileURL(path.join(V, p)))).default;
  if (!packs[p][k]) { console.log('חסרה בחבילה:', k); continue; }
  const b = Buffer.from(decodeVoice(packs[p][k]));
  out[k] = Math.round(Number(b.readBigInt64LE(b.lastIndexOf('OggS') + 6)) / 480) / 100;
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
// חריגות: שורות שעוברות את תקרת הביטחון של comms.js (זמן קריאה ×2 + 4) או נאמרות לאט מאוד
for (const x of JSON.parse(fs.readFileSync(path.join(V, 'QUEUE.json'), 'utf8')).queue) {
  const d = out[x.key]; if (!d || !/^[mgh]\d/.test(x.key)) continue;
  const cap = Math.max(2.2, 0.8 + x.text.length * 0.055) * 2 + 4;
  if (d + 0.4 > cap) console.log(`ארוכה מהתקרה: ${x.key} ${x.char} ${d} שנ' (תקרה ${cap.toFixed(1)}, ${x.text.length} תווים)`);
}
console.log(Object.keys(out).length, 'הקלטות');

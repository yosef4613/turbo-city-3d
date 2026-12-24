// השרת שמקבל את המדידות של story_rec.js: node tests/review/story_rec.mjs <תיקייה>  →  <תיקייה>/<port>.jsonl לכל ריצה
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const D = process.argv[2]; fs.mkdirSync(D, { recursive: true });
http.createServer((q, r) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { try { const o = JSON.parse(b); if (o.img) { fs.writeFileSync(path.join(D, String(o.name).replace(/[^\w.-]/g, '_') + '.jpg'), Buffer.from(o.img.split(',')[1], 'base64')); r.end(); return; } fs.appendFileSync(path.join(D, String(+o.run) + '.jsonl'), JSON.stringify(o) + '\n'); } catch { /* */ } r.end(); }); }).listen(8969, '127.0.0.1');

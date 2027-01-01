#!/usr/bin/env node
// השורות של נהג המונית (src/systems/taxi/talk.js) ותור ההקלטות (data/voices/QUEUE_taxi.json) זהים, והמפתחות לא מתנגשים בתורים האחרים. node tests/taxi/lines.mjs
import fs from 'node:fs';
import { LINES } from '../../src/systems/taxi/talk.js';
const Q = JSON.parse(fs.readFileSync(new URL('../../data/voices/QUEUE_taxi.json', import.meta.url))), other = new Set(['QUEUE', 'QUEUE_shows'].flatMap((f) => JSON.parse(fs.readFileSync(new URL(`../../data/voices/${f}.json`, import.meta.url))).queue.map((q) => q.key)));
const want = new Map(Object.entries(LINES).flatMap(([g, L]) => L.map((t, i) => [`taxi.${g}.${i + 1}`, t]))), bad = [];
for (const q of Q.queue) { if (want.get(q.key) !== q.text) bad.push('לא תואם: ' + q.key); if (other.has(q.key)) bad.push('מפתח כפול: ' + q.key); want.delete(q.key); } for (const k of want.keys()) bad.push('חסר בתור: ' + k); if (Q.total !== Q.queue.length) bad.push('total');
console.log(bad.length ? bad.join('\n') : `✓ ${Q.queue.length} שורות, התור והקוד זהים`); process.exit(bad.length ? 1 : 0);

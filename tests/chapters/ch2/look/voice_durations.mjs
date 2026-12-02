#!/usr/bin/env node
// [סוכן D] אורך ההקלטות מול הזמן שהמשחק נותן לשורה (קול ↔ כתובית), בלי דפדפן.
// מפענח כל הקלטה (data/voices/pack_*.js, decode.js) ל-ogg ב-R_OUT/ogg, מודד ב-ffprobe, ומשווה ל:
//  - lineDuration של שיחה פנים אל פנים (src/systems/player/npc/converse.js: max(1.8, 0.075·n+0.4)) — שם השורה הבאה מתחילה
//    בזמן הזה גם אם הקול לא נגמר (next() → stopVoice) — כלומר הקלטה ארוכה יותר נקטעת;
//  - readTime של comms (src/systems/missions/comms.js) — רשת הביטחון 2·readTime+4.
// בנוסף: שורות פרק 2 — הטקסט ב-QUEUE.json מול missions_ch2.json, ומה מוקלט.
// שימוש: node tests/chapters/ch2/look/voice_durations.mjs   (R_OUT=/tmp/ch2/D)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, OUT } from './lib.mjs';
import { decodeVoice } from '../../../../data/voices/decode.js';

const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const idx = J('data/voices/index.json');
const queue = J('data/voices/QUEUE.json').queue;
const qByKey = new Map(queue.map((q) => [q.key, q]));
const ogg = path.join(OUT, 'ogg');
fs.mkdirSync(ogg, { recursive: true });

// כל השורות של קובצי הסיפור: id → {text, char, kind}
const story = new Map();
for (const f of fs.readdirSync(path.join(ROOT, 'data/story')).filter((f) => /^missions_ch\d\.json$/.test(f))) {
  const walk = (o, kind) => {
    if (Array.isArray(o)) { for (const v of o) walk(v, kind); return; }
    if (!o || typeof o !== 'object') return;
    const k = o.kind || (o.do && ['call', 'msg', 'radio', 'say'].includes(o.do) ? o.do : null) || (o.type === 'talk' ? 'scene' : null) || kind;
    if (o.id && typeof o.text === 'string' && o.char) story.set(o.id, { text: o.text, char: o.char, kind: kind || 'scene', file: f });
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, k);
  };
  walk(J('data/story/' + f), null);
}
const looks = J('data/story/npc_looks.json').characters;

const packs = new Map();
const packSrc = (name) => { if (!packs.has(name)) packs.set(name, fs.readFileSync(path.join(ROOT, 'data/voices', name), 'utf8')); return packs.get(name); };
const lineDuration = (n) => Math.max(1.8, 0.075 * n + 0.4);
const readTime = (n) => Math.max(2.2, 0.8 + n * 0.055);

const rows = [];
for (const [key, pk] of Object.entries(idx)) {
  if (!/^m\d\d\./.test(key)) continue;
  const src = packSrc(pk);
  const m = new RegExp('"' + key.replace(/\./g, '\\.') + '":"([^"]+)"').exec(src);
  if (!m) { rows.push({ key, err: 'אין בחבילה' }); continue; }
  const f = path.join(ogg, key + '.ogg');
  if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(decodeVoice(m[1])));
  const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  const dur = +(+pr.stdout.trim()).toFixed(2);
  const q = qByKey.get(key) || {};
  const st = story.get(key) || {};
  const n = (st.text || q.text || '').length;
  rows.push({ key, char: st.char || q.char, kind: st.kind, n, dur, lineDur: +lineDuration(n).toFixed(2), readT: +readTime(n).toFixed(2), sameText: !st.text || st.text === q.text, face: st.kind === 'scene' && !!looks[st.char] });
}
let cut = 0, sceneRec = 0;
console.log('מפתח · דמות · סוג · תווים · הקלטה(שנ׳) · lineDuration · readTime · נקטע בשיחה פנים אל פנים?');
for (const r of rows) {
  if (r.err) { console.log(r.key, r.err); continue; }
  const sceneLike = r.kind === 'scene';
  if (sceneLike) sceneRec++;
  const over = sceneLike && r.dur + 0.05 > r.lineDur;
  if (over) cut++;
  if (/^m0[6-9]|^m10/.test(r.key) || over) console.log(`${r.key} · ${r.char} · ${r.kind} · ${r.n} · ${r.dur} · ${r.lineDur} · ${r.readT} · ${over ? 'כן, ' + (r.dur + 0.05 - r.lineDur).toFixed(2) + ' שנ׳' : 'לא'}${r.sameText ? '' : ' · ⚠ הטקסט שונה מ-QUEUE'}`);
}
console.log(`\nשורות scene מוקלטות: ${sceneRec}; ארוכות מ-lineDuration (ייקטעו אם השיחה היא פנים אל פנים): ${cut}`);
const avg = rows.filter((r) => r.dur && r.n).reduce((a, r) => a + r.dur / r.n, 0) / rows.filter((r) => r.dur && r.n).length;
console.log(`קצב ממוצע בהקלטות: ${avg.toFixed(3)} שנ׳ לתו (lineDuration מניח 0.075)`);

// פרק 2: QUEUE מול missions_ch2.json
const ch2 = queue.filter((q) => /^m(0[6-9]|10)\./.test(q.key));
const diff = ch2.filter((q) => { const s = story.get(q.key); return !s || s.text !== q.text || s.char !== q.char; });
const done = ch2.filter((q) => q.status === 'done');
console.log(`\nפרק 2 ב-QUEUE: ${ch2.length} שורות, מוקלטות ${done.length} (${done.map((q) => q.key).join(', ')}), טקסט שונה: ${diff.length ? diff.map((q) => q.key).join(', ') : 'אין'}`);
const inIdx = ch2.filter((q) => idx[q.key]).map((q) => q.key);
const mism = ch2.filter((q) => (q.status === 'done') !== !!idx[q.key]).map((q) => q.key);
console.log(`ב-index.json: ${inIdx.join(', ') || '—'}; status≠index: ${mism.join(', ') || 'אין'}`);
// שורות msg מוקלטות — לא מושמעות (comms: msg → רק phoneMessage)
const msgRec = ch2.filter((q) => idx[q.key] && (story.get(q.key) || {}).kind === 'msg').map((q) => q.key);
console.log(`שורות msg מוקלטות (לא מושמעות כקול — הודעה כתובה בלבד): ${msgRec.join(', ') || 'אין'}`);

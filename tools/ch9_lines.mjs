#!/usr/bin/env node
// docs/v2/r9-ch9_lines.md → docs/v2/r9-ch9_lines.json: { m44: { open:{kind,lines}, talk:{key:{kind,lines}}, reveal, end, letter } }.
// המזהים לפי הסדר בקובץ (m44.01…). שורה שנוספה אחרי שהמשימה כבר נכתבה מתחילה ב-"+" ומקבלת מספר מעל כל הקיימים. בדיקה: --check
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = {}; let m = null, g = null, bad = 0; const extra = [];
for (const raw of fs.readFileSync(path.join(R, 'docs/v2/r9-ch9_lines.md'), 'utf8').split('\n')) {
  let t = raw.trim(), q; if ((q = t.match(/^## (m\d\d) (.+)$/))) { m = out[q[1]] = { name: q[2], n: 0, talk: {} }; m.id = q[1]; g = null; continue; }
  if (!m) continue; if ((q = t.match(/^### ([\w.]+)/))) { g = { kind: 'scene', lines: [] }; const k = q[1]; if (k.startsWith('talk.')) m.talk[k.slice(5)] = g; else m[k] = g; if (k === 'letter') g.kind = 'msg'; continue; }
  const add = t.startsWith('+'); if (add) t = t.slice(1).trim(); if (!t || !(q = t.match(/^([a-z_]+)(~?)(?: \(([^)]+)\))?: (.+)$/))) continue;
  const l = { char: q[1], text: q[4] }; if (q[3]) l.name = q[3]; if (q[2] && q[1] !== 'mordechai') l.note = 'בטלפון'; if (q[2] && q[1] === 'mordechai') l.note = 'בשידור'; if (l.text.length > 140) { bad++; console.log('ארוך', m.id, l.text); }
  g.lines.push(l); if (add) extra.push([m, l]); else l.id = `${m.id}.${String(++m.n).padStart(2, '0')}`;
}
for (const [mm, l] of extra) l.id = `${mm.id}.${String(++mm.n).padStart(2, '0')}`;
let n = 0; for (const x of Object.values(out)) { for (const s of [x.open, x.meet, x.reveal, x.end, x.letter, ...Object.values(x.talk)]) if (s) { if (s.kind === 'scene' && s.lines.every((l) => l.note)) s.kind = s.lines[0].note === 'בשידור' ? 'radio' : Object.values(x.talk).includes(s) ? 'scene' : 'call'; s.lines = s.lines.map((l) => ({ id: l.id, char: l.char, ...(l.name ? { name: l.name } : {}), text: l.text, ...(l.note ? { note: l.note } : {}) })); n += s.lines.length; } delete x.n; delete x.id; }
if (!process.argv.includes('--check')) fs.writeFileSync(path.join(R, 'docs/v2/r9-ch9_lines.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} משימות, ${n} שורות`); process.exit(bad ? 1 : 0);

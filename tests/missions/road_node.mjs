#!/usr/bin/env node
// (r5-story-drives) data/story/road.json: שלבים קיימים, דמויות קיימות, מזהים ייחודיים, יוני רק כשהוא ברכב, שורות מוקלטות בלי שינוי טקסט,
// פיצולים על כביש ובמרחק זה מזה, ואין שורה שחוזרת בשני מקומות. בלי דפדפן: node tests/missions/road_node.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadWorld } from './world_node.mjs';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', p), 'utf8'));
const road = J('story/road.json').steps, bad = [], net = createRoadNet(loadWorld().roads);
const chars = new Set(J('story/characters.json').characters.map((c) => c.id)), comp = J('story/companion.json'), away = new Set(comp.awayIn);
const steps = new Map(), text = new Map();
const files = fs.readdirSync(path.join(ROOT, 'data/story')).filter((f) => f.endsWith('.json') && f !== 'road.json');
const walk = (o, f) => { if (Array.isArray(o)) return o.forEach((x) => walk(x, f)); if (!o || typeof o !== 'object') return; if (typeof o.id === 'string' && typeof o.text === 'string') text.set(o.id, { t: o.text, f }); Object.values(o).forEach((x) => walk(x, f)); };
for (const f of files) { const d = J('story/' + f); walk(d, f); for (const m of d.missions || []) for (const s of m.steps || []) steps.set(s.id, { s, m }); }
const shows = fs.readdirSync(path.join(ROOT, 'src/systems/missions/actions')).filter((f) => /^ch1_road/.test(f)).map((f) => fs.readFileSync(path.join(ROOT, 'src/systems/missions/actions', f), 'utf8')).join('\n');
const used = new Map(), showN = {};
let nB = 0, nL = 0;
for (const [sid, d] of Object.entries(road)) {
  if (!steps.has(sid)) bad.push(`${sid}: אין שלב כזה`);
  let lastAt = {};
  for (const b of d.beats) {
    nB++;
    const F = b.fork || {}, L = [...(b.lines || []), ...(b.after || []), ...(F.ask || []), ...(F.onA || []), ...(F.onB || [])];
    if (!L.length) bad.push(`${sid}: קטע בלי שורות`);
    if (b.at != null) { const k = b.phase || ''; if (b.at < (lastAt[k] ?? 0)) bad.push(`${sid}: at לא לפי הסדר (${b.at})`); lastAt[k] = b.at; }
    if (b.show) { showN[b.show] = (showN[b.show] || 0) + 1; if (!new RegExp(`\\b${b.show}\\b\\s*[(:=]`).test(shows)) bad.push(`${sid}: אין אירוע בשם ${b.show}`); }
    for (const l of L) {
      nL++;
      if (!l.id || !l.text || !chars.has(l.char)) bad.push(`${sid}: שורה לא תקינה ${JSON.stringify(l).slice(0, 80)}`);
      if (l.text && l.text.length > 190) bad.push(`${sid} ${l.id}: ארוך מדי (${l.text.length})`);
      const o = text.get(l.id);
      if (/^(crew|comp|radio)\./.test(l.id)) { if (o && o.t !== l.text) bad.push(`${l.id}: הטקסט שונה מההקלטה`); } else if (o) bad.push(`${l.id}: המזהה כבר קיים ב-${o.f}`);
      if (used.has(l.id)) bad.push(`${l.id}: נאמרת פעמיים (${used.get(l.id)}, ${sid})`); used.set(l.id, sid);
      if (l.char === 'yoni' && (b.kind || 'call') === 'scene' && away.has(sid.split('.')[0])) bad.push(`${sid} ${l.id}: יוני לא ברכב במשימה הזאת`);
      if (['rivi', 'chani', 'esti', 'malki'].includes(l.char) && b.kind === 'scene' && !F.ask) bad.push(`${sid} ${l.id}: ${l.char} רק בטלפון, ברדיו או בהודעה`);
    }
    if (b.fork) { const [a, c] = [F.a, F.b], near = (q) => net.nearest(q.x, q.z, { maxDist: 30 }); if (!near(a) || !near(c)) bad.push(`${sid}: נקודת פיצול לא על כביש`); if (Math.hypot(a.x - c.x, a.z - c.z) < (a.r || 45) + (c.r || 45)) bad.push(`${sid}: נקודות הפיצול קרובות מדי`); }
  }
}
for (const b of J("story/road.json").jam || []) for (const l of b.lines) if (!chars.has(l.char) || used.has(l.id) || text.has(l.id)) bad.push(`פקק: ${l.id}`);
for (const [k, n] of Object.entries(showN)) if (n > 3 && k !== 'greet') bad.push(`האירוע ${k} חוזר ${n} פעמים`);
console.log(`${bad.length ? '✗' : '✓'} ${Object.keys(road).length} שלבים, ${nB} קטעים, ${nL} שורות · אירועים ${JSON.stringify(showN)}`);
for (const x of bad) console.log('  ' + x);
process.exit(bad.length ? 1 : 0);

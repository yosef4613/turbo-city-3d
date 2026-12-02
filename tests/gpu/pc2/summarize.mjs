#!/usr/bin/env node
// סיכום תוצאות round.mjs לטבלאות Markdown (לדוח): node .pc2/summarize.mjs [DIR=.pc2/out]
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'out'));
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
const J = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const L = [];

const plays = files.filter((f) => /_play/.test(f)).map((f) => ({ f, ...J(f) }));
if (plays.length) {
  L.push('### משחק רגיל', '', '| הרצה | עלייה (שנ\') | שניות עם פריים ≥250ms | אילו | נרגע משנייה | fps אחר כך (מינ\') | הפריים הראשון | הארוך | 1% נמוך | רזולוציה: התחלה → סוף |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const p of plays) {
    const x = p.play; if (!x) continue;
    L.push(`| ${p.f.replace('.json', '')} | ${(x.readyMs / 1000).toFixed(1)} | **${x.bad250}/${x.per.length}** | ${x.badSecs.join(',') || '—'} | ${x.calmFrom} | ${x.fpsAfterCalm} (${x.fpsAfterCalmMin}) | ${x.firstFrameMs} | ${Math.round(x.stats.max)} | ${x.stats.low1} | ${x.resStart ? x.resStart.slice(0, 2).join('×') + ` (${Math.round(x.resStart[2] * 100)}%)` : '?'} → ${x.resEnd ? x.resEnd.slice(0, 2).join('×') + ` (${Math.round(x.resEnd[2] * 100)}%)` : '?'} |`);
  }
  L.push('');
  for (const p of plays) { const x = p.play; if (!x) continue; L.push(`- ${p.f.replace('.json', '')} — fps/הפריים הארוך (מ"ש) לפי שנייה: ` + x.per.map((y) => `${y.s}:${y.fps}/${y.max}`).join(' ')); }
  L.push('');
}

const drives = files.filter((f) => /_drive/.test(f)).map((f) => ({ f, ...J(f) }));
if (drives.length) {
  L.push('### נסיעה', '', '| הרצה | שעה | aq | fps ממוצע | 1% נמוך | p95 (מ"ש) | הארוך (מ"ש) | פריימים >100ms | >50ms | מרחק (מ\') | קמ"ש | draw calls (מקס\') | משולשים | איכות | חילוצים | שגיאות |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const d of drives) {
    const x = d.drive; if (!x) { L.push(`| ${d.f} | ✗ ${d.fatal || ''} |`); continue; }
    L.push(`| ${d.f.replace('.json', '')} | ${x.tod}:00 | ${x.aq ? 'כן' : ''} | **${x.fps}** | ${x.low1} | ${x.p95} | ${Math.round(x.max)} | ${x.over100} | ${x.over50} | ${x.distM} | ${x.avgKmh} | ${x.callsAvg} (${x.callsMax}) | ${x.trisAvgM}M | ${x.render.q}@${x.render.resScale} | ${x.recov} | ${x.errors.length} |`);
  }
  L.push('');
}

const spots = files.filter((f) => /_spots/.test(f)).map((f) => ({ f, ...J(f) }));
if (spots.length) {
  const ids = [...new Set(spots.flatMap((s) => (s.spots ? s.spots.rows.map((r) => r.id) : [])))];
  L.push('### 8 הנקודות', '', '| נקודה | ' + spots.map((s) => `${s.f.replace('.json', '')} יום / לילה (fps) | הארוך יום / לילה | קריאות`).join(' | ') + ' |', '|---|' + spots.map(() => '---|---|---').join('|') + '|');
  for (const id of ids) {
    const cells = spots.map((s) => {
      const d = s.spots && s.spots.rows.find((r) => r.id === id && r.when === 'day'), n = s.spots && s.spots.rows.find((r) => r.id === id && r.when === 'night');
      return `${d ? d.fps : '—'} / ${n ? n.fps : '—'} | ${d ? Math.round(d.max) : '—'} / ${n ? Math.round(n.max) : '—'} | ${d ? d.calls : '—'}`;
    });
    L.push(`| ${id} | ${cells.join(' | ')} |`);
  }
  L.push('', spots.map((s) => `- ${s.f.replace('.json', '')}: איכות ${s.spots ? s.spots.render.q + '@' + s.spots.render.resScale + ' (pixelRatio ' + s.spots.render.pr + ')' : '?'} · שגיאות ${s.spots ? s.spots.errors.length : '?'}`).join('\n'), '');
}

const blacks = files.filter((f) => /_black/.test(f)).map((f) => ({ f, ...J(f) }));
if (blacks.length) {
  L.push('### מסך שחור', '', '| הרצה | פרמטרים | דגימות שחורות | אחוז שחור מקסימלי |', '|---|---|---|---|');
  for (const b of blacks) { const x = b.black; if (!x) continue; L.push(`| ${b.f.replace('.json', '')} | ${b.extra || '(ברירת מחדל)'} | **${x.black}/${x.n}** | ${Math.max(...x.samples)}% |`); }
  L.push('');
}

const ss = files.map((f) => J(f).screensaver).filter(Boolean);
L.push(`שומר מסך: ${ss.reduce((a, s) => a + s.hits, 0)} פעמים פעיל מתוך ${ss.reduce((a, s) => a + s.checks, 0)} בדיקות (כל 30 שנ').`);
console.log(L.join('\n'));

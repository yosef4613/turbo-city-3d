#!/usr/bin/env node
// טבלאות השוואה לסבב אחד (לדוח): node .pc2/make_section.mjs --dir .pc2/out --ref .pc2/out/<סבב-ייחוס> --cur <build> --prev <build> --refname <build>
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIR = arg('--dir', '.pc2/out'), REF = arg('--ref', ''), CUR = arg('--cur', 'cur'), PREV = arg('--prev', 'prev'), REFN = arg('--refname', 'ref');
const J = (d, f) => { try { return JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch { return null; } };
const ls = (d) => { try { return fs.readdirSync(d).filter((f) => f.endsWith('.json')); } catch { return []; } };
const f1 = (v) => (v == null || Number.isNaN(v) ? '–' : v.toFixed(1));
const sg = (v) => (v == null || Number.isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1));
const L = [];

// תנאים
const all = ls(DIR).map((f) => J(DIR, f)).filter(Boolean);
const ss = all.map((j) => j.screensaver).filter(Boolean);
L.push(`- **תנאים:** תהליכים אחרים בכרטיס — עד **${Math.max(0, ...ss.map((s) => s.foreignMax || 0))}%** (${ss.reduce((a, s) => a + s.checks, 0)} בדיקות, כל 30 שנ'); שומר מסך: ${ss.reduce((a, s) => a + s.hits, 0)}.`, '');

// משחק רגיל
const play = (tag, n) => { const j = J(DIR, `${tag}_play_${n}.json`); return j && j.play; };
const pr = [['prev', 1], ['prev', 2], ['cur', 1], ['cur', 2]].map(([t, n]) => [t, n, play(t, n)]).filter((x) => x[2]);
if (pr.length) {
  L.push('**משחק רגיל** (`?nosave&nomenu`, ‏60 שנ\' מהעלייה, סדר ABBA):', '', '| | שניות עם פריים ≥250ms | נרגע משנייה | הפריים הראשון | הארוך | fps אחרי שנרגע (מינ\') | הרזולוציה בסוף |', '|---|---|---|---|---|---|---|');
  for (const [t, n, x] of pr) {
    const res = x.resEnd ? `${Math.round(x.resEnd[2] * 100)}% (${x.resEnd[0]}×${x.resEnd[1]})` : '?';
    L.push(`| ${t === 'cur' ? '**' + CUR + '**' : PREV} (${n}) | **${x.bad250}/${x.per.length}** | ${x.calmFrom} | ${x.firstFrameMs}ms | ${Math.round(x.stats.max)}ms | ${x.fpsAfterCalm} (${x.fpsAfterCalmMin}) | ${res} |`);
  }
  L.push('');
}

// נסיעה
const drv = (tag, n) => { const j = J(DIR, `${tag}_drive_${n}.json`); return j && j.drive; };
const dcell = (x) => (x ? `${x.fps} fps · 1% ${x.low1} · p95 ${x.p95} · הארוך ${Math.round(x.max)} · ‎>50: ${x.over50} · ‎>100: ${x.over100} · ${x.distM} מ'` : '–');
const rows = [['d12', 'יום (12:00), ‏low@0.8 קפוא'], ['d22', 'לילה (22:00), ‏low@0.8 קפוא'], ['d12aq', 'יום, אוטומטית (`&aq`)']];
if (rows.some(([n]) => drv('cur', n) || drv('prev', n))) {
  L.push('**נסיעה** (נהג אוטומטי במסלול הקבוע, ‏60 שנ\'):', '', `| | ${PREV} | **${CUR}** |`, '|---|---|---|');
  for (const [n, label] of rows) {
    const c = drv('cur', n), p = drv('prev', n);
    L.push(`| ${label} | ${dcell(p)} | **${c ? c.fps : '–'}**${c ? dcell(c).slice(String(c.fps).length) : ''} |`);
  }
  const aq = drv('cur', 'd12aq');
  if (aq) L.push('', `האוטומטית ב-${CUR} מסתיימת ב-${aq.render.q}@${aq.render.resScale}. קריאות ציור/משולשים (נוכחית, יום): ${(drv('cur', 'd12') || {}).callsAvg} / ${(drv('cur', 'd12') || {}).trisAvgM}M.`);
  L.push('');
}

// gpuprobe
const probeMap = (j) => {
  const m = {};
  if (!j || !j.probe || !j.probe.rep) return m;
  for (const r of j.probe.rep.results) {
    const g = (re) => { const x = r.rows.find((x) => re.test(x.id) || re.test(x.name)); return x ? x.gpu : null; };
    m[r.spot + '|' + r.when] = { name: r.name, when: r.when, base: g(/^base$/), nopre: g(/מקדים/), ro0: g(/^ro0$/), composer: g(/^composer$/), r70: g(/70%/), r50: g(/50%/) };
  }
  return m;
};
const pj = J(DIR, 'cur_probe.json');
const pc = probeMap(pj), pref = probeMap(REF ? J(REF, 'cur_probe.json') : null);
if (Object.keys(pc).length) {
  L.push(`**gpuprobe** (זמן GPU לפריים, חציון, מ"ש; קנבס ${pj.probe.rep.meta.canvas} ב-${pj.probe.rep.meta.quality}, ‏100%):`, '', `| הנקודה | ${REFN} | **${CUR}** | ההפרש | בלי המעבר המקדים | ‏?ro=0 | חזרה ל-post | 70% | 50% |`, '|---|---|---|---|---|---|---|---|---|');
  for (const k of Object.keys(pc)) {
    const x = pc[k], y = pref[k] || {};
    L.push(`| ${x.name} (${x.when}) | ${f1(y.base)} | **${f1(x.base)}** | ${sg(y.base != null ? x.base - y.base : null)} | ${sg(x.nopre - x.base)} | ${sg(x.ro0 - x.base)} | ${sg(x.composer - x.base)} | ${f1(x.r70)} | ${f1(x.r50)} |`);
  }
  L.push('');
}

// 8 הנקודות
const spotsOf = (d, high) => { const f = ls(d).find((f) => (high ? /_spots_high\.json$/ : /_spots(_def)?\.json$/).test(f)); const j = f && J(d, f); return j && j.spots; };
const sc = spotsOf(DIR, false), sh = spotsOf(DIR, true), rc = REF ? spotsOf(REF, false) : null, rh = REF ? spotsOf(REF, true) : null;
if (sc || sh) {
  const cell = (s, id) => { if (!s) return '–'; const d = s.rows.find((r) => r.id === id && r.when === 'day'), n = s.rows.find((r) => r.id === id && r.when === 'night'); return `${d ? d.fps : '–'} / ${n ? n.fps : '–'}`; };
  const lng = (s, id) => { if (!s) return '–'; const d = s.rows.find((r) => r.id === id && r.when === 'day'), n = s.rows.find((r) => r.id === id && r.when === 'night'); return `${d ? Math.round(d.max) : '–'} / ${n ? Math.round(n.max) : '–'}`; };
  const ids = [...new Set((sc || sh).rows.map((r) => r.id))];
  L.push(`**8 הנקודות** (fps יום / לילה; ברירת מחדל ${sc ? sc.render.q + '@' + sc.render.resScale : '?'}, ‏high ${sh ? sh.render.q + '@' + sh.render.resScale : '?'}):`, '', `| | **${CUR}** ברירת מחדל | הארוך (מ"ש) | ${REFN} ברירת מחדל | **${CUR}** high | ${REFN} high | קריאות / משולשים ב-high |`, '|---|---|---|---|---|---|---|');
  for (const id of ids) {
    const h = sh && sh.rows.find((r) => r.id === id && r.when === 'day');
    L.push(`| ${id} | ${cell(sc, id)} | ${lng(sc, id)} | ${cell(rc, id)} | ${cell(sh, id)} | ${cell(rh, id)} | ${h ? h.calls + ' / ' + (h.tris / 1e6).toFixed(2) + 'M' : '–'} |`);
  }
  L.push('', `שגיאות: ברירת מחדל ${sc ? sc.errors.length : '–'}, ‏high ${sh ? sh.errors.length : '–'}.`, '');
}

// מסך שחור
const bl = ['def', 'high', 'nopost'].map((n) => [n, J(DIR, `cur_black_${n}.json`)]).filter((x) => x[1] && x[1].black);
if (bl.length) {
  L.push('**מסך שחור** (צילום בשנייה, ‏40 דגימות): ' + bl.map(([n, j]) => `${n === 'def' ? 'ברירת מחדל' : j.extra} — **${j.black.black}/${j.black.n}** (מקס' ${Math.max(...j.black.samples)}% שחור)`).join(' · ') + '.', '');
}

// אזהרות ושגיאות
const warn = new Map();
for (const j of all) for (const k of ['play', 'drive', 'spots', 'black', 'probe']) for (const w of (j[k] && j[k].warnings) || []) warn.set(w, (warn.get(w) || 0) + 1);
if (warn.size) L.push('**אזהרות בקונסול:** ' + [...warn].map(([w, n]) => `\`${w.slice(0, 120)}\` (×${n})`).join(' · '), '');

if (pj && pj.probe.rep.report) L.push('<details><summary>דוח gpuprobe המלא</summary>', '', '```', pj.probe.rep.report.trim(), '```', '</details>', '');
console.log(L.join('\n'));

#!/usr/bin/env node
// (הבעלים, 30.12) מישהו מדבר בטלפון, ויוצאים מהרכב באמצע המשפט: הקול ממשיך, יוסף מחזיק את הטלפון, והשיחה נשמעת עד הסוף.
// שימוש: node tests/missions/call_out.mjs --dist=<בנייה> [--only=m06,m09] [--shots=<תיקייה>]
import fs from 'node:fs';
import { openB, ROOT } from './breaker/lib.mjs';
import { readJson } from './world_node.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const only = (opt('only', '') || '').split(',').filter(Boolean), SHOTS = opt('shots', '');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
// שלבי נסיעה בסיפור שיש בהם שיחת טלפון של 3 שורות לפחות
const LIST = [];
for (const c of readJson('data/story/chapters.json').chapters) for (const m of readJson(c.file).missions) m.steps.forEach((s, i) => {
  for (const g of [].concat(s.beats || [], s.say || [])) if (g && g.kind === 'call' && /^(drive_to|pickup|deliver|follow|tow)/.test(s.type) && (g.lines || []).length >= 2 && !LIST.some((x) => x.id === m.id)) LIST.push({ id: m.id, i, ids: g.lines.map((l) => l.id) });
});
// הבדיקה מקשיבה לקול (audio:voice-start). שורה שעוד לא הוקלטה מופיעה בכתב בלבד, ולכן שיחה כזאת תיבדק כשתוקלט (m31 והלאה)
const REC = readJson('data/voices/index.json'), recorded = (x) => x.ids.every((id) => REC[id]), MUTE = LIST.filter((x) => !recorded(x)).map((x) => x.id);
const CASES = (only.length ? LIST.filter((x) => only.includes(x.id)) : LIST).filter(recorded).slice(0, only.length ? 99 : 4);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
console.log('שיחות נסיעה בסיפור: ' + LIST.map((x) => `${x.id}.${x.i}(${x.ids.length})`).join(' '));
if (MUTE.length) console.log('עוד לא הוקלטו, לא נבדקות: ' + MUTE.join(' '));
const h = await openB({ dist: opt('dist', 'dist'), fast: false }); // משפטים באורך האמיתי שלהם
try {
  for (const c of CASES) {
    const r = await h.ev(async (c) => {
      const { M, P, V, T } = B; await B.begin(c.id, c.i); if (!P.vehicle()) B.car('hatch');
      let seq = (T.events(1)[0] || { seq: 0 }).seq; const log = [], tick = () => { for (const e of T.events(200)) if (e.seq > seq) { seq = e.seq; if (/^audio:voice-(start|end)$/.test(e.type) && (e.payload.channel || 'dialog') !== 'radio') log.push({ t: e.type.slice(12), ...e.payload }); } };
      const on = () => { const s = log.filter((e) => e.t === 'start').at(-1); return s && !log.some((e) => e.t === 'end' && e.id === s.id) ? s : null; };
      for (let i = 0; i < 900 && !(on() && c.ids.includes(on().lineId)); i++) { T.step(4); tick(); if (i % 5 === 0) await B.wait(5); }
      const a = on(); if (!a || !c.ids.includes(a.lineId)) return { why: 'השיחה לא התחילה', log: log.map((e) => e.t + ':' + (e.lineId || e.id)), a: M.active() && M.active().objective };
      T.step(40); tick(); const was = P.vehicle(); P.exit(); let cut = null, phone = 0, foot = 0;
      const t0 = T.state().tick; for (let i = 0; i < 1800; i++) { T.step(4); tick(); if (!P.vehicle()) { foot++; if (P.phoning()) phone++; } const e = log.find((x) => x.t === 'end' && x.id === a.id); if (e && !cut) cut = { at: (T.state().tick - t0) / 60, left: e.left, cut: e.cut, why: e.why };
        if (i % 5 === 0) await B.wait(4); if (c.ids.at(-1) && log.some((x) => x.t === 'end' && log.some((s) => s.t === 'start' && s.id === x.id && s.lineId === c.ids.at(-1)))) break; }
      return { ends: log.filter((e) => e.t === 'end').map((e) => [e.cut, e.why, e.left].join('/')), was: !!was, foot: !P.vehicle(), first: a.lineId, dur: a.duration, cut, phone: Math.round(100 * phone / Math.max(1, foot)), heard: log.filter((e) => e.t === 'start').map((e) => e.lineId), rec: log.filter((e) => e.t === 'start' && e.recorded).length };
    }, c);
    if (SHOTS) await h.page.screenshot({ path: `${SHOTS}/${c.id}.png` });
    if (r.why) { ok(`${c.id}: ${r.why}`, false, JSON.stringify(r)); continue; }
    const rest = c.ids.slice(c.ids.indexOf(r.first)), twice = r.heard.filter((x, i) => r.heard.indexOf(x) !== i);
    ok(`${c.id}: יצאנו מהרכב באמצע "${r.first}" והקול ממשיך עד סוף המשפט`, r.was && r.foot && r.cut && r.cut.at > r.dur - 1.6, JSON.stringify(r.cut) + ' ' + r.ends.join(' ') + ` אורך ${r.dur}`);
    ok(`${c.id}: כל שאר השיחה נשמעת ברגל, כל שורה פעם אחת`, rest.every((x) => r.heard.includes(x)) && !twice.length, r.heard.join(' ') + (twice.length ? ' פעמיים: ' + twice : ''));
    ok(`${c.id}: הטלפון ביד בזמן השיחה`, r.phone > 50, r.phone + '%');
  }
} finally { await h.close(); }
if (!CASES.length) { bad++; console.log('✗ אין מה לבדוק'); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

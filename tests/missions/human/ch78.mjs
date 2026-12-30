#!/usr/bin/env node
// פרקים 7–8 (m31–m42) כמו שחקן שסיים את פרק 6: ברצף, במקשים ובנהיגה אמיתית, עם המעברים של המשחק עצמו (שיחת הטלפון, הקאט). בלי קפיצות.
// node tests/missions/human/ch78.mjs [--dist=] [--shots=] [--out=] [--keep=<תיקייה>] [--start=<save.json>] [--from=m31] [--upto=m42] [--saves] [--clumsy] [--stars]
//   --saves  שמירה וטעינה בכל שלב (פעם שנייה — בדף חדש) · --clumsy  טעויות: רכב אחר, יציאה באמצע, F סתם, מפה, מהלכים שגויים במשחקון · --stars  כוכבי משטרה בכל שלב
import fs from 'node:fs';
import { openGame } from './human.mjs';
import { makeMoves } from './ch78_moves.mjs';
const av = process.argv, has = (k) => av.includes('--' + k), arg = (k, d) => (av.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d, t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), params: '&flow' }), keep = arg('keep', '');
h.scenePics = !has('nopics');
const mv = await makeMoves(h), num = (id) => +id.slice(1);
let from = num(arg('from', 'm31')); const upto = num(arg('upto', 'm42'));
const sysErr = () => h.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
const seenErr = new Set(), errs = async (id) => { for (const e of await sysErr().catch(() => [])) if (!seenErr.has(e)) { seenErr.add(e); h.note(`${id}: שגיאת מערכת — ${e}`); } };
const act0 = h.act; let badN = 0, lastMode = '';
h.act = async (s, a, same) => {
  const k0 = await h.ev(() => window.__H.key()); let used = false, t = 0;
  for (let i = 0; i < 400; i++) {
    const bad = has('clumsy') && badN < 25; const r = await mv.act(bad); if (!r) break; used = true; if (bad) badN++;
    const q = await mv.st(), m = q.d && q.d.mode; if (m && a.stepId + m !== lastMode) { lastMode = a.stepId + m; h.log('      ▸ ' + m + ' "' + (q.a ? q.a.obj : '') + '" ' + JSON.stringify(q.d).slice(0, 120)); await h.shot(a.stepId + '_' + m); } else if (++t % 70 === 0) await h.shot(a.stepId + '_mid');
    if ((await h.ev(() => window.__H.key())) !== k0) break;
  }
  if (!used && await h.ev(() => [...document.querySelectorAll('*')].some((e) => !e.children.length && /הרכב תקוע/.test(e.textContent) && e.checkVisibility && e.checkVisibility({ checkOpacity: true })))) { h.log('      R — הרכב תקוע, חוזרים לכביש'); await h.tap('radio'); await h.step(90); }
  if (!used && a.stepId === 'm33.s2' && s.vid) { await h.exitCar(); return; } // "F — הנח" לא עובד מתוך רכב, והמשחק לא אומר לצאת
  // הסימון "הכניסה לרציף" נמצא מעבר לפס מים; עולים על הרציף מהשורש שלו
  if (!used && a.stepId === 'm34.s2' && !s.vid && a.target && a.target.label === 'הכניסה לרציף' && s.p.x > 935 && s.p.x < 962) { await h.walkTo({ x: 938, z: 1185.4 }, { near: 1, max: 900 }); }
  // המשימה מתחילה על הטיילת, ומעקה מפריד בינה לבין הכביש שעליו עובר קו הניווט: נוסעים ישר על הטיילת
  if (!used && /^m3[45]\.s1$/.test(a.stepId) && s.vid && a.target && s.p.z > 1210 && s.p.x < 1080) { await h.driveTo(a.target, { pts: [[s.p.x, s.p.z], [1058, 1300], [1046, 1220], [a.target.x, a.target.z]], max: 60 * 40 }); return; }
  if (!used && /^עלה ל.*\(E\)/.test(a.objective || '') && a.target) { if (s.vid) await h.exitCar(); const v = await h.ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target); if (v) await h.enterCar(v); return; }
  if (!used && a.target && s.vid && s.v.kind !== 'boat' && !a.need && Math.hypot(a.target.x - s.p.x, a.target.z - s.p.z) > (a.target.radius || 10)) { const r = await h.driveTo(a.target, { stopShort: 3, max: 60 * 45 }); if (r.ticks > 30) return; }
  if (!used) await act0(s, a, same);
};
if (arg('start')) { const q = JSON.parse(fs.readFileSync(arg('start'), 'utf8')); await h.restore(q.data); from = q.next; }
else { await h.skipTo('m' + String(from).padStart(2, '0')); h.log('דגלים:', await h.ev(() => { const M = window.__TC3D.api('missions'); return ['lighthouse_lit', 'story_complete', 'light2_site', 'light2_tower', 'light2_lit'].filter((f) => M.flag(f)).join(' '); })); await h.nearestCar(600); }
const out = [], saved = new Set();
for (let n = from; n <= upto; n++) {
  const id = 'm' + n; let steps = 0; badN = 0;
  // כמו שחקן: ממשיכים לשוטט עד שהטלפון מצלצל והמשימה מתחילה לבד; אם לא — G
  let s = await h.status(true), w = 0, last = '', pressed = -9999;
  const force = n === from && +arg('step', 0);
  for (; !force && w < 60 * 150 && !(s.a && s.a.id === id); w += 30) {
    await h.step(30); s = await h.status(true); const line = await h.ev(() => { const M = window.__TC3D.api('missions'), n = M.storyNext(); return n ? n.id + ' ' + n.state + ' ' + n.text : ''; });
    if (line !== last) { last = line; h.log(`      · ${(w / 60).toFixed(0)} שנ׳: ${line}`); await h.shot(id + '_bridge'); }
    if (/G לענות/.test(line) && line.startsWith(id) && w - pressed > 600) { await h.step(60); await h.shot(id + '_ring'); await h.tap('mission'); pressed = w; h.log('      · G'); }
  }
  h.log(`   גשר אל ${id}: ${w / 60} שנ׳, ${s.a ? 'פעילה ' + s.a.id : 'לא התחילה לבד'}`);
  const running = !!(s.a && s.a.id === id);
  const onStep = async (hh, s, k) => {
    steps++; if (!s.a || s.a.intro) return false;
    if (has('stars')) { await h.ev(() => window.__TC3D.api('police').setWanted(2, 'test')); await h.step(30); }
    if (has('saves') && !saved.has(s.a.stepId + (s.a.phase || ''))) { saved.add(s.a.stepId + (s.a.phase || '')); const dbg = () => h.ev(() => { try { return JSON.stringify(window.__st7.debug()).slice(0, 130); } catch { return ''; } }), d0 = await dbg(); const b = await h.status(), fresh = steps % 2 === 0; await h.reload(fresh); await mv.install(); let c = await h.status(); if (!c.a) { await h.tap('mission'); await h.step(60); c = await h.status(); }
      const d = Math.hypot(b.p.x - c.p.x, b.p.z - c.p.z); h.log(`   ⟲ ${fresh ? 'דף חדש ' : ''}${b.a.stepId}/${b.a.phase || ''} → ${c.a ? c.a.stepId + '/' + (c.a.phase || '') : 'כלום'}, זז ${Math.round(d)} מ' · ${c.a ? c.a.objective : ''}${(b.a.phase || '') !== (c.a && c.a.phase || '') ? '\n        לפני ' + d0 + '\n        אחרי ' + await dbg() : ''}`);
      if (!c.a || c.a.stepId !== b.a.stepId) h.note(`${id}: טעינה ב-${k} → ${c.a ? c.a.stepId : 'כלום'}`); if (d > 15) h.note(`${id}: אחרי טעינה ב-${k} יוסף זז ${Math.round(d)} מ'`); if (!!b.vid !== !!c.vid) h.note(`${id}: אחרי טעינה ב-${k} ${c.vid ? 'יושב ברכב' : 'בלי רכב'} (לפני: ${b.vid ? 'ברכב' : 'ברגל'})`); await h.shot(id + '_reload'); await errs(id); return false; }
    if (has('clumsy') && steps < 14) { const z = (n + steps + +arg('seed', 0)) % 5; h.log('   ⚡ ' + ['F סתם', 'יוצא מהרכב והולך', 'רכב אחר', 'מפה ו-Esc', 'E וקפיצה'][z]);
      if (z === 0) for (let j = 0; j < 8; j++) await h.tap('action', 3);
      if (z === 1) { if (s.vid) await h.exitCar(); await h.hold('up', 200); }
      if (z === 2) { if (s.vid) await h.exitCar(); const v = await h.ev(([p, me]) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.id !== me && o.driver !== 'ai'), [s.p, s.vid]); if (v) { await h.enterCar(v); await h.hold('up', 120); } }
      if (z === 3) { await h.tap('map'); await h.step(30); await h.tap('map'); await h.tap('pause'); await h.step(20); await h.tap('pause'); await h.step(20); }
      if (z === 4) { await h.tap('use'); await h.step(90); await h.hold('handbrake', 20); }
      await h.step(30); await h.shot(id + '_mess' + z); await errs(id); }
    return false;
  };
  try { out.push(await h.play(id, { running, force: !running, from: force || undefined, onStep, patience: 90, maxFails: 4 })); } catch (e) { h.note(`${id}: חריגה ${e.stack.slice(0, 300)}`); break; }
  await errs(id);
  if (!out.at(-1).ok) h.note(`${id}: הושלמה בפקודה, לא במקשים`);
  if (keep) { fs.mkdirSync(keep, { recursive: true }); fs.writeFileSync(`${keep}/${id}.json`, JSON.stringify({ next: n + 1, id, data: await h.dump() })); }
}
console.log('\n===== סיכום =====');
for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · נסיעה ${r.drive || 0} שנ׳ · שורות ${r.lines} · כישלונות: ${r.fails.join(',') || 'אין'} · מתים: ${(r.dead || []).join('; ') || 'אין'}${r.why ? ' · ' + r.why : ''}`);
for (const n of h.notes) console.log('  ! ' + n);
console.log('שגיאות מערכת:', (await sysErr()).join(' | ') || 'אין', '· קונסול:', [...new Set(h.errors)].slice(0, 5).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000) + ' שנ׳');
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ out, notes: h.notes, timeline: h.timeline, errors: h.errors }, null, 1));
await h.close(); process.exit(out.every((r) => r.ok) ? 0 : 1);

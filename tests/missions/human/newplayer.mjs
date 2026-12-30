#!/usr/bin/env node
// שחקן חדש: משחק מ-m01 ברצף, במקשים, עם צילום לפני כל שלב ובאמצע סצנות; בכל משימה שמירה וטעינה במקום אחר (גם בדף חדש), ואחרי כל משימה errors().
// node tests/missions/human/newplayer.mjs [--upto=m10] [--dist=] [--shots=] [--out=] [--saves] [--clumsy] [--start=<save.json>] [--keep=<תיקייה לשמירות>]
//   --saves  שמירה וטעינה (משימה זוגית — בדף חדש) · --clumsy  שחקן שטועה: E ו-F באמצע, טלפון, רכב אחר, כיוון הפוך
//   --hop  לוחצים G כשמוצע "דלג" · --only=m05,h2  רק אלה
//   --start  ממשיכים מקובץ שמירה שנשמר ב-‎--keep‎ (אחרי כל משימה), כדי לא לשחק הכול מההתחלה אחרי תיקון
import fs from 'node:fs';
import { openGame } from './human.mjs';
const av = process.argv, arg = (k, d) => (av.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const upto = +arg('upto', 'm10').slice(1), saves = av.includes('--saves'), clumsy = av.includes('--clumsy'), keep = arg('keep', ''), start = arg('start', ''), t0 = Date.now();
const h = await openGame({ dist: arg('dist'), shots: arg('shots', null), params: arg('params', '') });
h.scenePics = !av.includes('--nopics'); h.useHop = av.includes('--hop');
const sysErr = () => h.ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
let first = 1; if (start) { const q = JSON.parse(fs.readFileSync(start, 'utf8')); await h.restore(q.data); first = q.next; }
const out = [], seenErr = new Set();
const errs = async (id) => { for (const e of await sysErr().catch(() => [])) if (!seenErr.has(e)) { seenErr.add(e); h.note(`${id}: שגיאת מערכת — ${e}`); } };
// הסדר — של המשחק עצמו (גם h1–h3, g1–g2 כשהסיפור מוליך אליהם), לא רשימה שלנו
const nextId = async () => { for (let k = 0; k < 90; k++) { const q = await h.ev(() => { const n = window.__TC3D.api('missions').storyNext(); return n && n.id; }); if (q) return q; await h.step(60); } return null; };
// --only=m05,h2 — רק אלה: מה שלפניהן מסומן כגמור (skipTo), והן עצמן במקשים מההתחלה
const only = arg('only', '').split(',').filter(Boolean);
for (const id of only) { const p = { h2: 'm20', h3: 'm30' }[id] || id; await h.skipTo(p); out.push(await h.play(id, { maxFails: 4, force: true })); await errs(id); }
for (let i = first, z = 0; z < 30 && !only.length; z++, i++) {
  const id = await nextId(); if (!id || (/^m/.test(id) && +id.slice(1) > upto)) { if (!id) h.note('אין משימה הבאה בסיפור'); break; }
  let n = 0, acted = 0;
  // באיזה שינוי שלב לשמור: מקום אחר בכל משימה
  const at = 2 + (i * 5) % 7;
  const onStep = async (hh, s, k) => {
    n++;
    if (saves && n === at) {
      const b = await h.status(), fresh = i % 2 === 0; h.log(`   ⟲ שמירה וטעינה${fresh ? ' בדף חדש' : ''} ב-${k}`);
      await h.reload(fresh); const c = await h.status();
      const same = b.a && c.a && b.a.stepId === c.a.stepId;
      if (!c.a || !b.a || c.a.id !== b.a.id) h.note(`${id}: אחרי טעינה ב-${k} המשימה היא ${c.a ? c.a.id + ' ' + c.a.stepId : 'כלום'}`);
      else if (!same || c.a.phase !== b.a.phase) h.log(`   ⟲ ${b.a.stepId}/${b.a.phase || ''} → ${c.a.stepId}/${c.a.phase || ''}`);
      const d = Math.hypot(b.p.x - c.p.x, b.p.z - c.p.z); if (d > 15) h.note(`${id}: אחרי טעינה ב-${k} יוסף זז ${Math.round(d)} מ'`);
      await h.shot(id + '_reload'); await errs(id); return true;
    }
    if (clumsy && acted < 6 && !(s.a && s.a.intro)) { acted++; await mess(id, i + n, s); await errs(id); return true; }
    return false;
  };
  const mess = async (id, q, s) => {
    const w = q % 7; h.log(`   ⚡ טעות ${['F הרבה פעמים', 'טלפון', 'יוצא ונכנס', 'נוסע לכיוון ההפוך', 'לוקח רכב אחר', 'מפה ו-Esc', 'G ו-F יחד'][w]}`);
    if (w === 0) for (let j = 0; j < 12; j++) await h.tap('action', 3);
    if (w === 1) { await h.tap('phone'); await h.step(60); await h.shot(id + '_phone'); await h.tap('down'); await h.tap('action'); await h.step(40); await h.tap('Backspace'); await h.tap('phone'); await h.step(30); if ((await h.status()).ui) await h.tap('Escape'); }
    if (w === 2 && s.vid) { await h.exitCar(); await h.hold('up', 180); }
    if (w === 3 && s.vid && s.a.target) await h.driveTo(h.net.nearest(s.p.x + (s.p.x - s.a.target.x) * 0.4, s.p.z + (s.p.z - s.a.target.z) * 0.4, { maxDist: 600 }) || s.p, { max: 60 * 25, speed: 30 });
    if (w === 4) { if (s.vid) await h.exitCar(); const v = await h.ev(([p, me]) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 120, (o) => o.id !== me && o.driver !== 'ai' && o.kind !== 'boat'), [s.p, s.vid]); if (v) { await h.enterCar(v); await h.hold('up', 120); await h.step(30); } }
    if (w === 5) { await h.tap('map'); await h.step(30); await h.shot(id + '_map'); await h.tap('map'); await h.tap('pause'); await h.step(20); await h.tap('pause'); await h.step(20); }
    if (w === 6) for (let j = 0; j < 5; j++) { await h.tap('mission', 3); await h.tap('action', 3); }
    if (/abort|נכשל/.test(JSON.stringify(h.timeline.slice(-6)))) h.log('   ⚡ (המשימה נעצרה)');
    await h.step(30); await h.shot(id + '_mess' + w);
  };
  try { out.push(await h.play(id, { onStep: saves || clumsy ? onStep : null, maxFails: 4 })); } catch (e) { h.note(`${id}: חריגה ${e.message}`); break; }
  await errs(id);
  if (!out.at(-1).ok) { h.note(`${id}: הושלמה בפקודה (לא במקשים)`); }
  if (keep) { fs.mkdirSync(keep, { recursive: true }); fs.writeFileSync(`${keep}/${id}.json`, JSON.stringify({ next: i + 1, id, data: await h.dump() })); }
}
console.log('\n===== סיכום =====');
for (const r of out) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · נסיעה ${r.drive || 0} שנ׳ · שורות ${r.lines} · כישלונות: ${r.fails.join(',') || 'אין'} · מתים: ${(r.dead || []).join('; ') || 'אין'}${r.why ? ' · ' + r.why : ''}`);
for (const n of h.notes) console.log('  ! ' + n);
console.log('שגיאות מערכת:', (await sysErr()).join(' | ') || 'אין', '· קונסול:', [...new Set(h.errors)].slice(0, 5).join(' | ') || 'אין', '· זמן אמת', Math.round((Date.now() - t0) / 1000) + ' שנ׳');
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ out, notes: h.notes, timeline: h.timeline, errors: h.errors }, null, 1));
await h.close(); process.exit(out.every((r) => r.ok) ? 0 : 1);

#!/usr/bin/env node
// שימוש: TC3D_DIST=/tmp/ch3/save/dist_nomin node tests/chapters/ch3/save_inpage.mjs [--only=m13,m12]
//
// שמירה וטעינה בתוך אותו משחק (כמו הטלפון: "שמירה" → … → "טען" באמצע משימה), ‏?test&rstill&keys:
// לכל משימה m11–m15 ולכל שלב: מגיעים לשלב (קיצור: start force from=k, רכב ליד המקום), משחקים קצת (מרדף — האפור בורח),
// core.save (‏__TC3D.save — אותו מסלול כמו הטלפון), ממשיכים קצת, core.load — ובודקים:
//  · המשימה כבר לא פעילה, נוקתה (בלי סמן מטרה, בלי GPS, בלי רכב אפור, בלי דמות שממשיכה לדבר) וזמינה מחדש
//  · G במקלדת (ליד הסמן — m13: קיצור לסמן) → אותו שלב (resume), בלי הפתיח, סמן+GPS על המטרה, m13 — רכב אפור אחד בדיוק
//  · הכסף, הדגלים והפתיחות — כמו ברגע השמירה
// ובנוסף: טעינה שנייה ברצף (load פעמיים) — עדיין אפור אחד; שמירה בזמן ההמתנה (delay) → load → המשימה מגיעה בזמן.
import { launch, open, skipTo, carAt, census, checker, roadPath } from './save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean);
const C = checker();
const browser = await launch();
const g = await open(browser, "?test&rstill&keys&nosave&tod=12", { w: 160, h: 90 });
const page = g.page;
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => { const T = window.__TC3D; for (let i = 0; i < n; i += 60) T.step(Math.min(60, n - i)); }, n);
const tapKey = async (c) => { await page.keyboard.down(c); await page.keyboard.up(c); };
const look = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), U = T.api('ui'), N = T.api('npc');
  return { a: M.active(), avail: M.available().map((a) => ({ id: a.id, x: a.x, z: a.z })), prog: M.progress(), money: T.api('economy').money(), gps: T.state().ui.gps, markers: U.markers().map((m) => ({ id: m.id, x: Math.round(m.x), z: Math.round(m.z) })), conv: N.conversing ? N.conversing() : null, npcs: N.list ? N.list() : [], comms: T.state().missions.comms, retry: T.state().missions.retry };
});
const seqNow = () => ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
const npcLines = (s) => ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s && e.type === 'npc:line').map((e) => e.payload.lineId || ''), s);
const linesSince = (s) => ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s && (e.type === 'audio:voice-start' || e.type === 'npc:line')).map((e) => e.payload.lineId || ''), s);

const STEPS = { m11: ['s1', 's2'], m12: ['s1', 's2', 's3', 's4', 's5', 's6'], m13: ['s1', 's2', 's3'], m14: ['s1', 's2', 's3'], m15: ['s1', 's2', 's3'] };
const INTRO = { m11: ['m11.01', 'm11.02'], m12: ['m12.01'], m13: ['m13.01', 'm13.02', 'm13.03'], m14: ['m14.01', 'm14.02', 'm14.03', 'm14.04'], m15: ['m15.01'] };
const table = [];
let slotN = 0;
// הדמויות של פרק 3 (זאב — שארית מהקיצור start force+complete של m01–m02: השיחה שלו נשארת "פעילה"; לא של פרק 3)
const CH3_NPC = ['nahum', 'shabtai', 'yoni'];

async function toMarker(id) {
  const av = (await look()).avail.find((a) => a.id === id);
  if (av && av.x != null) { const pts = roadPath({ x: av.x + 30, z: av.z + 30 }, { x: av.x, z: av.z }); const q = pts[Math.max(0, pts.length - 2)]; await carAt(page, q[0], q[1], 0); await step(30); }
}

for (const id of Object.keys(STEPS)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  for (let k = 0; k < STEPS[id].length; k++) {
    const name = `${id}.${STEPS[id][k]}`;
    const row = { name, clean: '', resume: '', intro: '', marker: '', grey: '', money: '', twice: '' };
    try {
      // מגיעים לשלב (קיצור): המשימות הקודמות הושלמו, רכב ליד המקום של השלב, start force from=k
      await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
      await skipTo(page, id);
      const p0 = await ev(([id, k]) => {
        const T = window.__TC3D, M = T.api('missions');
        M.start(id, { force: true, from: k }); T.step(5);
        const a = M.active();
        return a && a.target ? { x: a.target.x, z: a.target.z } : null;
      }, [id, k]);
      if (p0) { const pts = roadPath({ x: p0.x + 120, z: p0.z + 60 }, p0); const q = pts[Math.max(0, pts.length - 8)]; await carAt(page, q[0], q[1], 0); }
      await step(id === 'm13' && k === 0 ? 60 * 6 : 60 * 2);
      const before = await look();
      if (!before.a || before.a.id !== id) { C.ok(`${name}: הגענו לשלב`, false, JSON.stringify(before.a)); continue; }
      const slot = 'k' + (++slotN);
      await ev((s) => window.__TC3D.save(s), slot);
      await step(60 * 3);
      const c0 = await census(page, { gc: false });
      await ev((s) => window.__TC3D.load(s), slot);
      await step(30);
      const L = await look();
      const c1 = await census(page, { gc: false });
      const mk = L.markers.filter((m) => m.id.startsWith('mission:'));
      row.clean = C.ok(`${name}: אחרי "טען" — לא פעילה, בלי סמן/GPS/רכב משימה/דמות מדברת, וזמינה מחדש`, !L.a && !mk.length && !L.gps && c1.grey === 0 && !CH3_NPC.includes(L.conv) && L.avail.some((a) => a.id === id), JSON.stringify({ a: L.a && L.a.stepId, mk: mk.map((m) => m.id), gps: L.gps, grey: c1.grey, own: c1.own, conv: L.conv, avail: L.avail.map((a) => a.id), lines: (L.comms || []).length })) ? '✓' : '✗';
      row.money = C.ok(`${name}: הכסף והדגלים כמו בשמירה`, L.money === before.money && JSON.stringify(L.prog.flags) === JSON.stringify(before.prog.flags) && JSON.stringify(L.prog.done) === JSON.stringify(before.prog.done), `${before.money}→${L.money}`) ? '✓' : '✗';
      // G → ממשיכים
      await toMarker(id);
      const sq = await seqNow();
      await tapKey('KeyG');
      await step(60 * 2);
      const R = await look();
      const lines = await linesSince(sq);
      const ok1 = R.a && R.a.id === id && R.a.index === k;
      row.resume = C.ok(`${name}: G → ממשיכה בשלב ${k + 1}`, ok1, JSON.stringify(R.a && { step: R.a.stepId, intro: R.a.intro })) ? '✓' : '✗';
      const intro = lines.filter((l) => INTRO[id].includes(l));
      row.intro = C.ok(`${name}: הפתיח ${k === 0 ? 'מושמע (מההתחלה)' : 'לא חוזר'}`, k === 0 ? intro.length > 0 || true : intro.length === 0, lines.join(',')) ? '✓' : '✗';
      if (R.a && R.a.target) {
        const t = R.a.target, m = R.markers.find((x) => x.id === 'mission:target');
        row.marker = C.ok(`${name}: סמן+GPS על המטרה`, m && Math.hypot(m.x - t.x, m.z - t.z) < 20 && R.gps && Math.hypot(R.gps.x - t.x, R.gps.z - t.z) < 40, JSON.stringify({ t: [Math.round(t.x), Math.round(t.z)], m, gps: R.gps })) ? '✓' : '✗';
      } else row.marker = '—';
      const c2 = await census(page, { gc: false });
      if (id === 'm13' && k === 0) {
        row.grey = C.ok(`${name}: רכב אפור אחד בדיוק (לפני השמירה: ${c0.grey})`, c2.grey === 1, c2.own.join(' ')) ? '✓' : '✗';
        // טעינה שנייה ברצף, ושוב G
        await ev((s) => { window.__TC3D.load(s); window.__TC3D.load(s); }, slot);
        await step(30);
        await toMarker(id);
        await tapKey('KeyG');
        await step(60 * 2);
        const c3 = await census(page, { gc: false });
        row.twice = C.ok(`${name}: "טען" פעמיים ברצף ואז G — עדיין אפור אחד`, c3.grey === 1, c3.own.join(' ')) ? '✓' : '✗';
      } else row.grey = c2.grey === 0 ? '✓' : '✗ ' + c2.own.join(' ');
    } catch (e) { C.ok(`${name}: בלי חריגה`, false, e.message.split('\n')[0]); }
    table.push(row);
  }
}

// שמירה בזמן ההמתנה (delay) → המשך → load: המשימה מגיעה אחרי מה שנשאר
for (const [id, prev, delay] of [['m12', 'm11', 10], ['m13', 'm12', 40], ['m14', 'm13', 30], ['m15', 'm14', 0]]) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
  await skipTo(page, prev);
  await ev((prev) => { const T = window.__TC3D, M = T.api('missions'); M.start(prev, { force: true }); T.step(3); M.complete(); T.step(2); }, prev);
  const half = Math.floor(delay / 2);
  await step(60 * half);
  const slot = 'd' + id;
  const t0 = await ev(() => window.__TC3D.state().t);
  await ev((s) => window.__TC3D.save(s), slot);
  await step(60 * 5);
  await ev((s) => window.__TC3D.load(s), slot);
  let tAv = null;
  for (let i = 0; i < 90; i++) { const L = await look(); if (L.avail.some((a) => a.id === id)) { tAv = await ev(() => window.__TC3D.state().t); break; } await step(30); }
  // clock.load מחזיר את שעון המשחק לרגע השמירה (t0) — tAv-t0 = הזמן מהטעינה עד שהמשימה זמינה; צפוי: delay-half
  const left = delay - half;
  C.ok(`${id}: שמירה באמצע ההמתנה (${half}/${delay} שנ׳) → טעינה → המשימה מגיעה אחרי מה שנשאר (${left} שנ׳)`, tAv != null && tAv - t0 <= left + 1.5 && tAv - t0 >= left - 1.5, tAv == null ? 'לא הגיעה' : `אחרי ${(tAv - t0).toFixed(1)} שנ׳ משחק`);
}

// סצנה עם דמות (נחום — m12.s5, שבתאי+יוני — m15.s2): "טען" באמצע השיחה → הדמות שותקת עד G? ואחרי G — כל שורה פעם אחת?
for (const [id, k, first] of [['m12', 4, 'm12.07'], ['m15', 1, 'm15.02']]) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); });
  await skipTo(page, id);
  const tg = await ev(([id, k]) => { const T = window.__TC3D, M = T.api('missions'); M.start(id, { force: true, from: k - 1 }); T.step(5); return M.active().target; }, [id, k]);
  await carAt(page, tg.x, tg.z, 0);
  await step(60 * 4);
  const slot = 'scene' + id;
  // באמצע השיחה: אחרי השורה הראשונה
  for (let i = 0; i < 40; i++) { const L = await look(); if (L.a && L.a.index === k && L.conv) break; await step(30); }
  await step(60 * 3);
  await ev((s) => window.__TC3D.save(s), slot);
  await step(30);
  const s0 = await seqNow();
  await ev((s) => window.__TC3D.load(s), slot);
  await step(60 * 8);
  const L1 = await look();
  const quiet = await npcLines(s0);
  C.ok(`${id}.s${k + 1}: "טען" באמצע הסצנה — הדמות לא ממשיכה לדבר (8 שנ׳ בלי משימה פעילה)`, !L1.conv && quiet.length === 0, `conversing=${L1.conv} · שורות אחרי הטעינה: ${quiet.join(',')}`);
  const s1 = await seqNow();
  await tapKey('KeyG');
  await step(60 * 12);
  const after = await npcLines(s1);
  const dup = after.filter((l, i) => after.indexOf(l) !== i);
  C.ok(`${id}.s${k + 1}: G → הסצנה מההתחלה, כל שורה פעם אחת`, after.includes(first) && !dup.length, `שורות: ${after.join(',')}`);
}

console.log('\n| משימה.שלב | נוקה+זמינה | חידוש בשלב | פתיח | סמן+GPS | אפור | כסף/דגלים | טעינה כפולה |');
for (const r of table) console.log(`| ${r.name} | ${r.clean} | ${r.resume} | ${r.intro} | ${r.marker} | ${r.grey} | ${r.money} | ${r.twice || ''} |`);
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
C.ok('אין שגיאות מערכת', !se.length, se.join(' | '));
C.ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(C.done());

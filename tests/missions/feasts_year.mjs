// הלוח והחגים לאורך כל השנה (r8-chagim).  node tests/missions/feasts_year.mjs            — רק Node: הלוח, השעון, הקפיצות והשמירה
//   node tests/missions/feasts_year.mjs --no-build (או --dist=<תיקייה>)                    — גם בדפדפן: כל חג בעיר, קריאות ציור, משימה פתוחה
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toAbs, fromAbs, fromCivil, dateText, letters } from '../../src/shared/hebcal.js';
import { calendar as cal, FEASTS, restOf } from '../../src/shared/calendar.js';
import { isShabbat, outOfShabbat, restCard, dayLabel, hoursToRest, afterRest } from '../../src/shared/shabbat.js';
import { createClock } from '../../src/core/clock.js';
import { condOk } from '../../src/systems/missions/sidestories/cond.js';
import { bakeWorld } from '../../tools/bake_world.mjs';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2), arg = (k) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
let pass = 0, bad = 0;
const ok = (n, c, i = '') => { if (c) pass++; else bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };

// ---------- הלוח מול הלוח של Node ----------
{
  const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const M = { Nisan: 1, Iyar: 2, Sivan: 3, Tamuz: 4, Av: 5, Elul: 6, Tishri: 7, Heshvan: 8, Kislev: 9, Tevet: 10, Shevat: 11, Adar: 12, 'Adar I': 12, 'Adar II': 13 };
  let wrong = 0; const a0 = fromCivil(2024, 1, 1), n = 366 * 40;
  for (let a = a0; a < a0 + n; a++) { const p = Object.fromEntries(f.formatToParts(new Date((a - 719163) * 864e5)).map((x) => [x.type, x.value])), q = fromAbs(a); if (+p.day !== q.d || M[p.month] !== q.m || +p.year !== q.y || toAbs(q.y, q.m, q.d) !== a) wrong++; }
  ok('התאריך העברי נכון', !wrong, `${n} ימים מול הלוח של הדפדפן`);
  ok('אותיות', letters(15) === 'ט״ו' && letters(16) === 'ט״ז' && letters(5787) === 'תשפ״ז' && letters(5) === 'ה׳' && dateText(toAbs(5787, 13, 14)) === 'י״ד באדר ב׳');
}
// ---------- שלושים שנות משחק (שנה = 28 ימים, 4 עונות של שבוע) ----------
{
  cal.reset(); let mism = 0, off = 0, gap = 0, back = 0; const seen = {}, N = 840, SEAS = ['אביב', 'קיץ', 'סתיו', 'חורף'], MONTHS = { אביב: [1, 2, 3], קיץ: [3, 4], סתיו: [6, 7], חורף: [9, 10, 11, 12, 13] }, wrongSeason = [];
  for (let day = 1; day <= N; day++) {
    const a = cal.absOf(day), i = (day - 1) % 7, s = SEAS[Math.floor((day - 1) / 7) % 4];
    if (a % 7 !== cal.dow(day) || a % 7 !== i) mism++;
    if (!!restOf(a) !== !!cal.rest(day)) off++;
    if (day > 1) { const d = a - cal.absOf(day - 1); if (i ? d !== 1 : d < 8) gap++; if (d <= 0) back++; }
    if (!MONTHS[s].includes(fromAbs(a).m)) wrongSeason.push([day, s, dateText(a)]);
    const f = cal.feast(day, 12); if (f) { const q = (seen[f.key] ??= { id: f.id, before: 0, during: 0, first: day }); if (!cal.rest(day)) q[f.during ? 'during' : 'before']++; }
  }
  const keys = Object.values(seen), n = Object.fromEntries(FEASTS.map((f) => [f.id, keys.filter((k) => k.id === f.id).length]));
  ok('יום השבוע מתאים לתאריך, והשבוע מתחיל בראשון', !mism, `${N} ימי משחק`); ok('ימי המנוחה לפי התאריך', !off);
  ok('בתוך השבוע יום אחרי יום, ובין שבוע לשבוע — קדימה', !gap && !back);
  ok('החודש מתאים לעונה של אותו שבוע', !wrongSeason.length, JSON.stringify(wrongSeason.slice(0, 3)));
  ok('כל חג חוזר כל 3 שנות משחק', FEASTS.every((f) => n[f.id] === (f.id === 'sukkot' ? 20 : 10)), JSON.stringify(n));
  const thin = keys.filter((k) => k.before < 1 || k.before + k.during < 3); ok('לכל חג לפחות 3 ימי חול של הכנות וחג', !thin.length, JSON.stringify(thin));
  ok('כבר בעונה הראשונה יש חג', cal.feast(1, 12).id === 'pesach');
}
// ---------- השעון ----------
{
  const got = []; const c = createClock({ emit: (t) => { if (t === 'clock:shabbat') got.push(restCard(c.day).title + ' / ' + restCard(c.day).sub); } }, { tod: 17 }); let inside = 0, late = 0;
  for (let i = 0; i < 24 * 60 * 200; i++) { c.advance(1); if (isShabbat(c.day, c.tod)) inside++; if (c.gate) c.pass(); if (isShabbat(c.day, c.tod)) late++; }
  ok('השעון לא נכנס לשבת ולחג, 200 ימים', !inside && !late, `כרטיסים: ${got.length}`);
  ok('הכרטיסים', ['שבת שלום / ממשיכים במוצאי שבת', 'חג שמח / ממשיכים במוצאי החג'].every((x) => got.includes(x)), [...new Set(got)].join(' · '));
  ok('יום הכיפורים — רק התאריך', got.includes('י׳ בתשרי / ממשיכים בערב שאחרי') || got.some((x) => /^י׳ בתשרי/.test(x)));
  let out = 0; for (let d = 1; d <= 120; d++) for (let t = 0; t < 24; t += 0.5) { const q = outOfShabbat(d, t); if (isShabbat(q.day, q.tod) || q.day < d) out++; } ok('כל שעה מוכתבת יוצאת אחרי החג', !out);
}
// ---------- מוצאי שבת וסוף עונה: הערב ממשיך את התאריך של אותו יום, והקפיצה בין השבועות רק בחצות ----------
{
  cal.reset(); const N = 28 * 48, off = [], fs2 = [], jump = [], list = []; let sat = 0, ends = 0;
  for (let day = 1; day <= N; day++) {
    const a = cal.absOf(day), end = day % 7 === 0;
    for (const tod of [18, 19.6, 21, 23.99]) if (cal.eve(day, tod) !== a + 1 || cal.date(day, tod).text !== dateText(a + 1)) off.push([day, tod, cal.text(day, tod)]);
    if (cal.eve(day, 0) !== a || cal.eve(day, 17.99) !== a) off.push([day, 'יום', cal.text(day, 12)]);
    if (cal.dow(day) === 6) { sat++; if (dayLabel(day, 19.6) !== 'מוצאי שבת' || isShabbat(day, 19.6)) off.push([day, 'תווית']); }
    if (end) { // מוצאי השבת האחרונה של העונה: לא קישוטים של החג הבא, ולא תאריך שלו; החג הבא ברשימה, קרוב, ולפי הסדר
      ends++; const d = cal.feast(day, 12), n = cal.feast(day, 21), next = cal.feast(day + 1, 12);
      if (n && next && n.key === next.key && !(d && d.key === n.key)) fs2.push([day, n.id]);
      const L = cal.coming(day, 21); if (L.length !== 8 || L.some((x, i) => x.days < 0 || (i && x.days < L[i - 1].days))) list.push([day, L.map((x) => x.id + x.days).join()]);
      for (const f of FEASTS) { const j = cal.dayOf(f.id, day, 21), q = j && cal.feast(j, 21); if (n && n.id === f.id ? j : !j || j <= day || !q || q.id !== f.id) list.push(['קפיצה', day, f.id, j]); }
    } else if (cal.eve(day, 23.99) !== cal.eve(day + 1, 0)) jump.push(day); // בתוך השבוע אין קפיצה בחצות
  }
  ok(`אחרי השקיעה: מחר בלוח, בכל ${N} הימים, ${sat} מוצאי שבת ו-${ends} סופי עונה`, sat === N / 7 && !off.length, JSON.stringify(off.slice(0, 3)));
  ok('במוצאי סוף העונה לא מקושט החג של העונה הבאה', !fs2.length, JSON.stringify(fs2.slice(0, 3))); ok('בתוך העונה התאריך לא קופץ בחצות', !jump.length, JSON.stringify(jump.slice(0, 3))); ok('רשימת החגים תקינה גם במוצאי סוף העונה', !list.length, JSON.stringify(list.slice(0, 2)));
}
// ---------- קפיצה לחג, התאריך של היום, ושמירה ----------
{
  const off = []; for (const f of FEASTS) for (const [day, tod] of [[1, 11], [1, 20], [23, 9], [70, 17.9], [100, 21]]) {
    const c = createClock({ emit() {} }, { tod, day }); c.set(tod, day); const d0 = c.day, was = cal.feast(c.day, c.tod), j = c.jumpToFeast(f.id), q = cal.feast(c.day, c.tod);
    if (was && was.id === f.id ? j : !j || !q || q.id !== f.id || q.during || isShabbat(c.day, c.tod) || c.day <= d0 || c.day > d0 + 91) off.push([f.id, day, tod, q && q.id, c.day]);
    const s = JSON.parse(JSON.stringify(c.save())), t = cal.text(c.day, c.tod), w = dayLabel(c.day, c.tod); c.load(s); if (cal.text(c.day, c.tod) !== t || dayLabel(c.day, c.tod) !== w) off.push(['save', f.id, day]);
    const L = cal.coming(c.day, c.tod); if (L.length !== 8 || L.some((x, i) => i && x.days < L[i - 1].days)) off.push(['list', f.id, day, L.length]);
  }
  ok('מעבר לכל חג, מכל יום ושעה, ואותו תאריך אחרי שמירה', !off.length, JSON.stringify(off.slice(0, 4)));
  const T = fromCivil(2026, 12, 30); let real = true; const r = createClock({ emit() {} }, { tod: 10, day: 9, today: () => T, real: () => real });
  ok('לפי התאריך של היום', cal.text(r.day, 10, true) === 'כ׳ בטבת תשפ״ז' && dayLabel(r.day, 10) === 'יום רביעי', cal.text(r.day, 10, true) + ' · ' + dayLabel(r.day, 10));
  r.set(10, r.day + 1); ok('ומתקדם עם הימים', cal.text(r.day, 10) === 'כ״א בטבת'); r.load({ t: 5, tod: 12, day: 30, scale: 1 }); ok('בטעינה חוזרים להיום', cal.text(30, 12) === 'כ׳ בטבת');
  real = false; r.setRealDate(false); const was = cal.text(30, 12); cal.reset(); ok('חזרה לקצב המשחק: בדיוק הלוח הרגיל', cal.text(30, 12) === was);
  r.load({ t: 5, tod: 12, day: 37, scale: 1 }); ok('שמירה ישנה: אותו יום בשבוע כמו קודם', cal.dow(37) === (37 - 1) % 7 && cal.dow(r.day) === (r.day - 1) % 7);
}
// ---------- מתי משימת חג נפתחת ----------
{
  cal.reset(); const story = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/story/side/feast_${id}.json`), 'utf8')).start.if, c = { rosh: story('rosh'), shvat: story('shvat'), shavuot: story('shavuot') };
  const open = (id, day, tod) => condOk(c[id], { feast: () => cal.feast(day, tod), shmita: () => cal.shmita(day, tod) }), bad = [], eve = [], sh = []; let early = 0;
  const N = 28 * 48; for (let day = 1; day <= N; day++) for (const tod of [1, 9, 12, 17.9, 19.7, 23]) { if (isShabbat(day, tod)) continue;
    const f = cal.feast(day, tod), q = cal.date(day, tod);
    if (open('rosh', day, tod)) { early++; if (q.m !== 6 || q.d >= 29) eve.push([day, tod, q.text]); } else if (f && f.id === 'rosh' && f.left > 1) eve.push(['סגור', day, tod]);
    for (const id of ['shvat', 'shavuot']) if (f && f.id === id && open(id, day, tod) === (q.y % 7 === 0)) sh.push([id, day, q.full]);
    const h = hoursToRest(day, tod); if (tod < 18 && !!cal.rest(day + 1) !== Number.isFinite(h)) bad.push([day, tod, h]); }
  const roshYears = new Set(); for (let day = 1; day <= N; day++) if (!cal.rest(day) && open('rosh', day, 12)) roshYears.add(cal.feast(day, 12).key);
  ok('השופר: נפתח לפני ערב ראש השנה, ולא בערב החג', early > 0 && !eve.length, JSON.stringify(eve.slice(0, 3))); ok('השופר נפתח בכל פעם שהחג חוזר', roshYears.size === 16, `${roshYears.size}`);
  ok('שנת שמיטה: אין משימת נטיעה או זריעה, ובשאר השנים יש', !sh.length, JSON.stringify(sh.slice(0, 3)));
  ok('כמה נשאר עד שבת וחג', !bad.length && hoursToRest(6, 16.5) === 1.5 && hoursToRest(5, 16.5) === (cal.rest(6) ? 1.5 : Infinity) && afterRest(6) === 'במוצאי שבת', JSON.stringify(bad.slice(0, 3)));
}
// ---------- הבנייה המוקדמת מכירה את הלוח (synagogue/layout.js ← shabbat ← calendar) ----------
{ const [q] = bakeWorld(path.join(ROOT, 'data')), dist = arg('dist') || process.env.TC3D_DIST, f = dist && path.join(dist, 'data', q.file); ok('bake_world רץ', q.source.length > 1000); if (f && fs.existsSync(f)) ok('והטביעה בבנייה זהה', JSON.parse(fs.readFileSync(f, 'utf8')).key === JSON.parse(q.source).key); else if (dist) ok('הטביעה נמצאת בבנייה', false, f); }
cal.reset();

// ---------- בדפדפן ----------
if (argv.includes('--no-build') || arg('dist') || process.env.TC3D_DIST) {
  const { open } = await import('./probe_lib.mjs'), dist = arg('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist');
  const ids = (arg('only') || FEASTS.map((f) => f.id).join()).split(',');
  const h = await open(dist, '&quality=low&nohud&tod=11', { width: 320, height: 180 });
  const base = await h.ev(() => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); if (T.api('player').vehicle()) T.api('player').exit(); M._doneForTest(['m02']); T.step(60); return { prog: T.api('render').renderer().info.programs.length }; });
  for (const id of ids) {
    const r = await h.ev(async (id) => {
      const T = window.__TC3D, C = T.api('city'), M = T.api('missions'), F = C.feasts(), I = () => T.api('render').renderer().info, out = { draws: {} };
      const see = (x, z, lx, lz) => { T.api('player').teleport({ x, z, heading: 0 }); const y = T.api('world').heightAt(x, z) + 2.4; T.api('render').setCameraOverride({ x, y, z, lx, ly: y - 0.6, lz, fov: 65 }); T.step(30); T.step(1); T.step(1); T.step(1); return F.info().draws; };
      T.setTime(11, T.state().day); T.jumpToFeast(id); F.refresh(); T.step(30); const i = F.info(); out.key = i.key; out.ms = i.ms; out.sets = i.sets.length; out.tris = i.tris; out.big = i.maxCell; out.homes = i.homes;
      for (const k of i.sets.map((s) => s.key)) { const s = F.sites[k]; out.draws[k] = see(s.x + 6, s.z + 14, s.x, s.z); }
      const H = F.homesNear(1335, 1900, 1)[0]; if (H) out.draws.home = see(H[0] + Math.sin(H[2]) * 9, H[1] - Math.cos(H[2]) * 9, H[0], H[1]);
      T.api('render').setCameraOverride(null); out.open = M._sides().open.filter((x) => x.startsWith('ss_feast_')); out.prog = I().programs.length;
      // ערב ובוקר אחר כך, עד סוף החג: בלי שגיאה, והתפאורה יורדת אחריו
      for (let k = 0; k < 12 && F.info().key.startsWith(id); k++) { T.setTime(20, T.state().day); T.step(4); T.setTime(11, T.state().day + 1); T.step(4); } out.after = F.info().key;
      return out;
    }, id);
    ok(`${id}: נבנה`, r.key.startsWith(id) && r.sets >= 1 && r.homes > 100, `${r.ms} מ"ש, ${r.sets} מקומות, ${r.homes} בתים, ${Math.round(r.tris / 1000)} אלף משולשים`);
    ok(`${id}: עד 4 קריאות ציור ב-low`, Object.values(r.draws).every((n) => n >= 1 && n <= 4), JSON.stringify(r.draws));
    ok(`${id}: משימת החג פתוחה, ורק שלו`, r.open.length === 1 && r.open[0] === 'ss_feast_' + id, r.open.join());
    ok(`${id}: התפאורה יורדת אחרי החג`, !r.after.startsWith(id), r.after || 'אין חג');
    ok(`${id}: בלי תוכנית שיידר חדשה`, r.prog <= base.prog + 2, `${base.prog} ← ${r.prog}`); base.prog = Math.max(base.prog, r.prog);
  }
  // שעתיים לפני שבת וחג: אין משימה חדשה; משימה שכבר רצה לא נכנסת פנימה, והשעון מחכה לה; אחריהם הכול נפתח
  const w = await h.ev(() => {
    const T = window.__TC3D, M = T.api('missions'), C = T.api('core'), o = {}, ids = () => M.available().map((a) => a.id); const Q = (d, t) => { C.setTime(t, d); T.step(90); };
    T.setTime(12, 6); T.api('player').teleport({ x: 1700, z: 1500, heading: 0 }); Q(6, 14); o.open = ids().length; Q(6, 16.2); o.late = ids(); o.sides = M._sides().open; const n = M.storyNext(); o.text = n && n.text; o.job = M.startJob((M.jobs().find((j) => j.available) || {}).id);
    Q(6, 15.5); const s = M._sides().open[0] || ids()[0]; o.id = s; o.ok = M.start(s, { force: true }); T.setTime(17.9, 6); T.step(60 * 40); o.tod = C.time().tod; o.day = T.state().day; o.active = !!M.active();
    M.abort(); for (let i = 0; i < 40 && T.state().day === 6; i++) T.step(60); o.after = [T.state().day, Math.round(T.state().tod * 10) / 10]; T.step(300); o.again = ids().length; return o;
  });
  ok('פחות משעתיים לשבת: שום משימה לא נפתחת, ויש הסבר', w.open > 0 && !w.late.length && !w.sides.length && /במוצאי/.test(w.text || '') && !w.job, JSON.stringify(w));
  ok('משימה פעילה לא נמשכת לתוך השבת', w.ok && w.active && w.day === 6 && w.tod < 18, `${w.day} ${w.tod}`); ok('ואחרי שבת הכול נפתח', w.after[0] >= 7 && w.after[1] >= 19.5 && w.again > 0, JSON.stringify([w.after, w.again]));
  // שמיטה: פירות בלבד
  const m = await h.ev(() => { const T = window.__TC3D, F = T.api('city').feasts(), M = T.api('missions'), g = (d) => { T.setTime(11, d); F.refresh(); T.step(60); return { key: F.info().key, open: M._sides().open.filter((x) => x.startsWith('ss_feast_')), tris: F.info().sets.map((s) => s.tris) }; }; return [g(28 * 2 + 23), g(28 * 14 + 25)]; });
  ok('ט״ו בשבט בשמיטה: פירות בלבד, בלי משימה', m[0].open[0] === 'ss_feast_shvat' && !m[1].open.length && /^shvat.*shmita/.test(m[1].key), JSON.stringify(m));
  ok('בלי שגיאות בקונסול', !h.errors.length, h.errors.slice(0, 3).join(' | ')); await h.close();
  // לא נבנה כלום תוך כדי נסיעה
  const g = await open(dist, '&quality=low&nohud&tod=11&feast=purim', { width: 320, height: 180 });
  const d = await g.ev(() => {
    const T = window.__TC3D, F = T.api('city').feasts(), P = T.api('player'), V = T.api('vehicles'), id = P.vehicle(); if (T.api('missions').active()) T.api('missions').abort(); V.teleport(id, { x: 2003, z: 1660, heading: 0 }); T.step(30);
    const was = F.info().key; T.input.hold('up'); T.step(200); const sp = V.get(id).speed; T.jumpToFeast('shavuot'); T.step(30); T.step(30); const mid = F.info().key, sp2 = V.get(id).speed;
    T.input.clear(); T.input.hold('handbrake'); T.step(400); T.step(1); T.input.clear(); return { was, sp: Math.round(sp), sp2: Math.round(sp2), mid, end: F.info().key };
  });
  ok('בנסיעה התפאורה לא מתחלפת, ובעצירה כן', d.sp > 2 && d.sp2 > 2 && d.mid === d.was && d.end.startsWith('shavuot'), JSON.stringify(d)); await g.close();
}
console.log(`feasts_year: ${pass} עברו, ${bad} נכשלו`);
process.exit(bad ? 1 : 0);

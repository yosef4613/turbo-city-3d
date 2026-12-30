// הלוח והחגים לאורך כל השנה (r8-chagim).  node tests/missions/feasts_year.mjs            — רק Node: הלוח, השעון, הקפיצות והשמירה
//   node tests/missions/feasts_year.mjs --no-build (או --dist=<תיקייה>)                    — גם בדפדפן: כל חג בעיר, קריאות ציור, משימה פתוחה
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toAbs, fromAbs, fromCivil, dateText, letters } from '../../src/shared/hebcal.js';
import { calendar as cal, createCalendar, FEASTS, restOf } from '../../src/shared/calendar.js';
import { isShabbat, outOfShabbat, restCard, dayLabel } from '../../src/shared/shabbat.js';
import { createClock } from '../../src/core/clock.js';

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
// ---------- עשר שנים של משחק ----------
{
  cal.reset(); let mism = 0, playedRest = 0, days = 0, day = 1; const seen = {}, y0 = fromAbs(cal.absOf(1)).y;
  for (; fromAbs(cal.absOf(day)).y < y0 + 10; day++) {
    const a = cal.absOf(day); days++;
    if (a % 7 !== cal.dow(day)) mism++;
    if (!!restOf(a) !== !!cal.rest(day)) playedRest++;
    const f = cal.feast(day, 12); if (f) { const s = (seen[f.key] ??= { id: f.id, before: 0, during: 0 }); if (!cal.rest(day)) s[f.during ? 'during' : 'before']++; }
  }
  const keys = Object.values(seen), n = Object.fromEntries(FEASTS.map((f) => [f.id, keys.filter((k) => k.id === f.id).length]));
  ok('יום השבוע מתאים לתאריך', !mism, `${days} ימי משחק`);
  ok('ימי המנוחה לפי התאריך', !playedRest);
  ok('כל חג חוזר בכל שנה', FEASTS.every((f) => n[f.id] >= 9 && n[f.id] <= 11), JSON.stringify(n));
  const thin = keys.slice(1, -1).filter((k) => k.before + k.during < 3); ok('לפני כל חג יש ימי הכנות', !thin.length, thin.length ? JSON.stringify(thin) : `לפחות ${Math.min(...keys.slice(1, -1).map((k) => k.before + k.during))} ימי חול`);
  ok('שנה של משחק באורך סביר', days / 10 > 70 && days / 10 < 125, `${Math.round(days / 10)} ימים, מתוכם כ-${Math.round((days - Array.from({ length: days }, (_, i) => cal.rest(i + 1)).filter(Boolean).length) / 10)} ימי חול`);
}
// ---------- השעון ----------
{
  const got = []; const c = createClock({ emit: (t) => { if (t === 'clock:shabbat') got.push(restCard(c.day).title + ' / ' + restCard(c.day).sub); } }, { tod: 17 }); let inside = 0, late = 0;
  for (let i = 0; i < 24 * 60 * 200; i++) { c.advance(1); if (isShabbat(c.day, c.tod)) inside++; if (c.gate) c.pass(); if (isShabbat(c.day, c.tod)) late++; }
  ok('השעון לא נכנס לשבת ולחג, 200 ימים', !inside && !late, `כרטיסים: ${got.length}`);
  ok('הכרטיסים', ['שבת שלום / ממשיכים במוצאי שבת', 'חג שמח / ממשיכים במוצאי החג', 'שנה טובה / ממשיכים במוצאי החג'].every((x) => got.includes(x)), [...new Set(got)].join(' · '));
  ok('יום הכיפורים — רק התאריך', got.includes('י׳ בתשרי / ממשיכים בערב שאחרי') || got.some((x) => /^י׳ בתשרי/.test(x)));
  let out = 0; for (let d = 1; d <= 120; d++) for (let t = 0; t < 24; t += 0.5) { const q = outOfShabbat(d, t); if (isShabbat(q.day, q.tod) || q.day < d) out++; } ok('כל שעה מוכתבת יוצאת אחרי החג', !out);
}
// ---------- קפיצה לחג, התאריך של היום, ושמירה ----------
{
  const off = []; for (const f of FEASTS) for (const [day, tod] of [[1, 11], [1, 20], [23, 9], [70, 17.9], [100, 21]]) {
    cal.reset(); const c = createClock({ emit() {} }, { tod, day }); c.set(tod, day); const was = cal.feast(c.day, c.tod); const j = c.jumpToFeast(f.id), q = cal.feast(c.day, c.tod);
    if (was && was.id === f.id ? j : !j || !q || q.id !== f.id || q.during || isShabbat(c.day, c.tod)) off.push([f.id, day, tod, q && q.id]);
    const s = JSON.parse(JSON.stringify(c.save())), t = cal.text(c.day, c.tod), w = dayLabel(c.day, c.tod); c.load(s); if (cal.text(c.day, c.tod) !== t || dayLabel(c.day, c.tod) !== w) off.push(['save', f.id, day]);
  }
  ok('מעבר לכל חג, מכל יום ושעה, ואותו תאריך אחרי שמירה', !off.length, JSON.stringify(off.slice(0, 4)));
  const T = fromCivil(2026, 12, 30), mk = (real) => createClock({ emit() {} }, { tod: 10, today: () => T, real: () => real });
  const r = mk(true); ok('לפי התאריך של היום', cal.text(r.day, 10, true) === 'כ׳ בטבת תשפ״ז' && dayLabel(r.day, 10) === 'יום רביעי', cal.text(r.day, 10, true) + ' · ' + dayLabel(r.day, 10));
  r.set(10, r.day + 1); ok('ומתקדם עם הימים', cal.text(r.day, 10) === 'כ״א בטבת'); r.setRealDate(false); ok('חזרה לקצב המשחק שומרת את התאריך', cal.text(r.day, 10) === 'כ״א בטבת' && !cal.real);
  const o = mk(false); o.load({ t: 5, tod: 12, day: 37, scale: 1 }); const d = cal.absOf(37) - T; ok('שמירה ישנה בלי לוח: ליד התאריך של היום, ויום השבוע לא משתנה', Math.abs(d) <= 3 && cal.dow(37) === (37 - 1) % 7, `הפרש ${d}`);
  o.load({ t: 5, tod: 12, day: 9, scale: 1, cal: { a: 'x', abs: null } }); ok('לוח פגום בשמירה לא מפיל', Number.isFinite(cal.absOf(9)));
  let j = 0; const q = createCalendar(); let prev = q.seasonPos(1, 0); for (let day = 1; day < 100; day++) for (let t = 0; t < 24; t += 3) { const s = q.seasonPos(day, t); if (!(s >= 0 && s < 4) || (t !== 18 && t && Math.abs(s - prev) > 0.02 && Math.abs(s - prev) < 3.9)) j++; prev = s; } ok('העונה זזה בהדרגה, וקופצת רק בשקיעה', !j, String(j));
}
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
      T.setTime(11, T.state().day); out.jump = window.__jump ? 0 : 1;
      const cl = T.api('ui'); void cl; T.jumpToFeast(id); F.refresh(); T.step(30); const i = F.info(); out.key = i.key; out.ms = i.ms; out.sets = i.sets.length; out.tris = i.tris; out.big = i.maxCell; out.homes = i.homes;
      for (const k of i.sets.map((s) => s.key)) { const s = F.sites[k]; out.draws[k] = see(s.x + 6, s.z + 14, s.x, s.z); }
      const H = F.homesNear(1335, 1900, 1)[0]; if (H) out.draws.home = see(H[0] + Math.sin(H[2]) * 9, H[1] - Math.cos(H[2]) * 9, H[0], H[1]);
      T.api('render').setCameraOverride(null); out.open = M._sides().open.filter((x) => x.startsWith('ss_feast_')); out.prog = I().programs.length;
      // ערב ובוקר אחר כך, עד סוף החג: בלי שגיאה, והתפאורה יורדת אחריו
      for (let k = 0; k < 24 && F.info().key.startsWith(id); k++) { T.setTime(20, T.state().day); T.step(4); T.setTime(11, T.state().day + 1); T.step(4); } out.after = F.info().key;
      return out;
    }, id);
    ok(`${id}: נבנה`, r.key.startsWith(id) && r.sets >= 1 && r.homes > 100, `${r.ms} מ"ש, ${r.sets} מקומות, ${r.homes} בתים, ${Math.round(r.tris / 1000)} אלף משולשים`);
    ok(`${id}: עד 4 קריאות ציור ב-low`, Object.values(r.draws).every((n) => n >= 1 && n <= 4), JSON.stringify(r.draws));
    ok(`${id}: משימת החג פתוחה, ורק שלו`, r.open.length === 1 && r.open[0] === 'ss_feast_' + id, r.open.join());
    ok(`${id}: התפאורה יורדת אחרי החג`, !r.after.startsWith(id), r.after || 'אין חג');
    ok(`${id}: בלי תוכנית שיידר חדשה`, r.prog <= base.prog + 2, `${base.prog} ← ${r.prog}`); base.prog = Math.max(base.prog, r.prog);
  }
  // לא נבנה כלום תוך כדי נסיעה
  const d = await h.ev(async () => {
    const T = window.__TC3D, F = T.api('city').feasts(), P = T.api('player'); T.jumpToFeast('purim'); F.refresh(); T.step(5); const was = F.info().key;
    const v = T.api('vehicles').nearest(P.position().x, P.position().z, 4000, () => true); P.teleport({ x: 2003, z: 1660, heading: 0 }); T.step(10); const id = T.api('vehicles').spawn('sedan', { x: 2006, z: 1655, heading: 0 }, { driver: 'none' }); P.enter(id); T.step(120); void v;
    T.input.hold && T.input.hold('throttle', true); if (T.input.set) T.input.set('throttle', 1); T.step(150); const sp = Math.abs((T.api('vehicles').get(P.vehicle()) || {}).speed || 0); T.jumpToFeast('shavuot'); T.step(60); const mid = F.info().key, sp2 = Math.abs((T.api('vehicles').get(P.vehicle()) || {}).speed || 0);
    if (T.input.release) T.input.release('throttle'); if (T.input.set) T.input.set('throttle', 0); P.exit(); T.step(200); return { was, sp, sp2, mid, end: F.info().key };
  });
  if (d.sp > 2 && d.sp2 > 2) ok('בנסיעה התפאורה לא מתחלפת, ובעצירה כן', d.mid === d.was && d.end.startsWith('shavuot'), JSON.stringify(d)); else console.log('– בדיקת הנסיעה לא רצה (הרכב לא זז)', JSON.stringify(d));
  ok('בלי שגיאות בקונסול', !h.errors.length, h.errors.slice(0, 3).join(' | ')); await h.close();
}
console.log(`feasts_year: ${pass} עברו, ${bad} נכשלו`);
process.exit(bad ? 1 : 0);

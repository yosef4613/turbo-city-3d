// שמירות אמיתיות מ-2.0.4 ומ-2.0.9 בגרסה המאוחדת: כל עבודה שהייתה פתוחה — מתחילה, והרכב נוסע במקשים. לא נתקעים על רישיון או דלק.
// TC3D_DIST=<בנייה> node tests/int/oldjobs.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { start } from '../air/lib.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../save/fixtures'), JOBS = ['delivery', 'taxi', 'ambulance', 'tow', 'ground', 'photo', 'races']; // כל העבודות שהיו פתוחות ב-2.0.9
const S = await start(), { page, errors } = await S.open('?test&keys&blur=0&persist&budget&nomenu&quality=low&rq=low&tod=12&seed=7', { width: 480, height: 270 }), ev = (f, a) => page.evaluate(f, a);
let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); };
await page.waitForFunction(() => window.__TC3D && window.__TC3D.api('missions') && window.__TC3D.api('missions').license, null, { timeout: 90000 }); await ev(() => { window.ST = (k) => window.__TC3D.engine.loop.step(k, false); });
const drive = async (race) => { // המקש W: נוסעים בפועל (אם יש קיר מלפנים — אחורה)
  const a = await ev(() => { const v = window.__TC3D.api('vehicles').get(window.__TC3D.api('player').vehicle()); return v && { x: v.x, z: v.z, type: v.type }; }); if (!a) return { d: 0 };
  if (race) { // G אל קו הזינוק (אחרי הפתיחה), W אל הקו, ספירה, ונוסעים עד שהמירוץ מתחיל
    const lock = () => ev(() => !!(window.__TC3D.api('missions').active() || {}).locked), skip = async () => { for (let i = 0; i < 60 && (await lock()); i++) { await page.keyboard.down('KeyF'); await ev(() => ST(3)); await page.keyboard.up('KeyF'); await ev(() => ST(40)); await page.waitForTimeout(120); } }; /* הפתיח של המירוץ — מדלגים ב-F */
    await ev(() => ST(60)); await skip(); await page.keyboard.down('KeyG'); await ev(() => ST(3)); await page.keyboard.up('KeyG'); await ev(() => ST(120)); await skip(); await page.keyboard.down('KeyW'); let r = null;
    for (let i = 0; i < 12 && !(r && r.run); i++) r = await ev(() => { ST(90); const T = window.__TC3D, a = T.api('missions').active(), id = T.api('player').vehicle(), v = id && T.api('vehicles').get(id), q = T.api('economy').fuel; return { run: !!a && /נקודה/.test(a.objective || ''), v: v && Math.round(v.speed), type: v && v.type, fuel: q && q(id) && q(id).pct }; });
    await page.keyboard.up('KeyW'); return { d: r.run ? 99 : 0, ...r };
  }
  await ev(() => { const T = window.__TC3D, id = T.api('player').vehicle(), v = T.api('vehicles').get(id), r = T.api('city').nearestRoad(v.x, v.z, 200); if (r) T.api('vehicles').teleport(id, { x: r.x, z: r.z, heading: r.heading || 0 }); ST(20); }); // מהחניה ליד המוסך אל הכביש
  Object.assign(a, await ev(() => { const v = window.__TC3D.api('vehicles').get(window.__TC3D.api('player').vehicle()); return { x: v.x, z: v.z }; }));
  let best = 0, b = a; for (const k of ['KeyW', 'KeyS']) { await page.keyboard.down(k); await ev(() => ST(150)); await page.keyboard.up(k); b = await ev(() => { const T = window.__TC3D, id = T.api('player').vehicle(), v = T.api('vehicles').get(id), q = T.api('economy').fuel; return v && { x: v.x, z: v.z, type: v.type, fuel: q && q(id) && q(id).pct }; }) || b; best = Math.max(best, Math.hypot(b.x - a.x, b.z - a.z)); if (best > 12) break; }
  return { d: Math.round(best), type: b.type, fuel: b.fuel };
};
for (const f of ['v204_start', 'v204_middle', 'v204_end', 'v209_start', 'v209_middle', 'v209_end']) {
  const raw = JSON.parse(fs.readFileSync(path.join(DIR, f + '.json'), 'utf8')).raw, load = () => ev((raw) => { const T = window.__TC3D; localStorage['tc3d.save.old'] = raw; const r = T.load('old'); ST(90); return r; }, raw);
  ok(`${f}: נטענת`, await load());
  // נהיגה חופשית: ברכב שהשחקן נשמר בו, או ברכב מהמוסך שלו
  await ev(() => { const T = window.__TC3D, P = T.api('player'), E = T.api('economy'); if (P.mode() !== 'drive') { const c = E.ownedVehicles().find((v) => !v.boat), id = c && E.takeVehicle(c.id); if (id) P.enter(id, true); ST(60); } });
  const d0 = await drive(); ok(`${f}: נוהגים ברכב של השחקן`, d0.d > 5 && !(d0.fuel < 50), JSON.stringify(d0));
  if (/start/.test(f)) continue; // בתחילת המשחק עוד אין עבודות
  for (const j of JOBS) {
    await load();
    const s = await ev((j) => { const T = window.__TC3D, M = T.api('missions'); if (M.active()) M.abort(); ST(10); const q = M.jobs().find((x) => x.id === j), r = M.startJob(j); for (let i = 0; i < 40 && !(M.active() && !M.active().intro); i++) ST(15); const a = M.active(); return { avail: q && q.available, r, id: a && a.id, step: a && a.type, text: a && a.objective, mode: T.api('player').mode() }; }, j);
    let d = null; if (s.id) { // עולים לרכב כמו השחקן (רכב העבודה אם ניתן, אחרת הרכב שלו), ונוסעים
      await ev(() => { const T = window.__TC3D, P = T.api('player'), E = T.api('economy'); if (P.mode() !== 'drive') { const p = P.position(), near = T.api('vehicles').list().filter((v) => v.driver === 'none' && !/boat|heli|plane|bicycle/.test(v.type) && Math.hypot(v.x - p.x, v.z - p.z) < 60)[0], c = E.ownedVehicles().find((v) => !v.boat), id = near ? near.id : c && E.takeVehicle(c.id); if (id) P.enter(id, true); ST(40); } });
      d = await drive(j === 'races'); }
    const still = await ev(() => { const a = window.__TC3D.api('missions').active(); return a && a.id; });
    ok(`${f}: ${j} — מתחילה ונוסעים`, s.avail && s.id && d && d.d > 5 && !(d.fuel < 5) && still === s.id, JSON.stringify({ ...s, ...d, still }));
  }
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | ')); await S.close(); console.log(bad ? `${n - bad}/${n} עברו` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// חנות הסירות והמעגן (r5-boats) — במקשים אמיתיים (page.keyboard): הולכים על המזח, F לסירה למכירה, צבע, ניסיון בים, קנייה, הסירה מגיעה,
// E עולים, W/A/D שטים, E קושרים ויורדים, תדלוק, שדרוג, צבע, מכירה, שמירה וטעינה, שמירה ישנה.
// node tests/sea/boats.mjs [--only rules,shop,sail,keep,pose] [--shots <dir>] [--q low|high] [--tod 12] · TC3D_DIST — תיקיית הבנייה
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { createState } from '../../src/systems/boats/state.js';
import { MODELS, MOD, UP, upPrice, sellValue, statsOf } from '../../src/systems/boats/catalog.js';
import { BERTHS, SHOW, berthPose, PIER } from '../../src/systems/boats/berths.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const only = arg('only', 'rules,shop,sail,keep,pose').split(','), shots = arg('shots', '');
let bad = 0, n = 0;
const ok = (t, c, i = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };

// ---------- הכללים (בלי דפדפן) ----------
if (only.includes('rules')) {
  let cash = 1e6;
  const S = createState({ money: () => cash, spend: (v) => (cash >= v ? ((cash -= v), true) : false), earn: (v) => { cash += v; } });
  ok('12 דגמים: 10 מהמשחק הקודם (2,600–58,000 ₪), גומי ומפרשית', MODELS.length === 12 && MODELS.filter((m) => !['R-380', 'S-720'].includes(m.id)).length === 10 && Math.max(...MODELS.map((m) => m.price)) === 58000);
  const cnt = (c) => BERTHS.filter((b) => b.kind === 'mine' && b.cls === c).length;
  ok('10 מעגנים לפי גודל: 3 אופנועי ים, 3 עד 8 מ׳, 2 עד 12 מ׳, 2 יאכטות', cnt('jet') === 3 && cnt('small') === 3 && cnt('medium') === 2 && cnt('large') === 2);
  ok('כל דגם נכנס למקום שלו (רוחב ועומק)', SHOW.every((b) => MOD[b.model].beam + 0.8 <= b.w && MOD[b.model].len + 1.3 <= b.d));
  const got = []; for (let i = 0; i < 4; i++) got.push(S.buy('J-110', 0));
  ok('אופנוע ים רביעי — אין מקום, גם כשיש מקומות גדולים פנויים', got.slice(0, 3).every((r) => r.ok) && !got[3].ok, got[3].reason);
  const f = []; for (let i = 0; i < 8; i++) f.push(S.buy('M-600', 1));
  ok('סירה קטנה עוברת למקום גדול יותר כשהקטנים תפוסים, ונעצרת ב-7', f.slice(0, 7).every((r) => r.ok) && !f[7].ok && S.data.boats.length === 10);
  const a = S.data.boats.find((b) => b.model === 'M-600'), m = MOD['M-600'];
  const before = cash, o = S.order(a.id, 'engine', 1); S.apply(); S.finish();
  ok('שדרוג מנוע 1: המחיר ירד והמהירות עלתה ב-12%', o.ok && before - cash === upPrice(m, 'engine', 1) && Math.abs(S.stats(a).vK - 1.12) < 1e-9, `₪ ${before - cash}`);
  ok('אי אפשר לדלג לדרגה 3 או לשדרג פעמיים במקביל', !S.order(a.id, 'engine', 3).ok && S.order(a.id, 'tank', 1).ok && !S.order(a.id, 'elec', 1).ok);
  S.apply(); S.finish();
  const v = S.value(a), c0 = cash; S.sell(a.id);
  ok('מכירה: 60% מהסירה ו-40% מהשדרוגים', v === sellValue(m, { engine: 1, tank: 1 }) && cash - c0 === v && v > m.price * 0.6 - 26, `₪ ${v}`);
  const t = S.data.boats[0]; t.fuel = 10; cash = 3; const r = S.refuel(t.id);
  ok('תדלוק בלי מספיק כסף — ממלאים כמה שאפשר', r.ok && !r.full && r.cost === 3 && Math.abs(t.fuel - 25) < 0.01, r);
  const sv = S.save(); S.load({}); const e = S.data.boats.length; S.load(sv);
  ok('שמירה ישנה בלי סירות נטענת ריקה, ושמירה חדשה חוזרת במלואה', e === 0 && S.data.boats.length === sv.boats.length && JSON.stringify(S.save().boats) === JSON.stringify(sv.boats));
  S.load({ boats: [{ id: 'x', model: 'אין' }, { id: 'b1', model: 'Y-60', berth: 1, fuel: 1e9, up: { engine: 99 } }, { id: 'b1', model: 'J-110' }, null], job: { boat: 'zz', cat: 'engine' } });
  const q = S.data.boats;
  ok('רשומה פגומה: דגם לא מוכר נזרק, מעגן לא מתאים מוחלף, ערכים נחתכים', q.length === 1 && BERTHS.find((b) => b.n === q[0].berth).cls === 'large' && q[0].up.engine === 2 && q[0].fuel <= statsOf(MOD['Y-60'], q[0].up).tank && !S.data.job, q[0]);
  ok('5 סוגי שדרוג', Object.keys(UP).length === 5);
}

if (only.some((o) => o !== 'rules')) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: shots ? { width: 1280, height: 720 } : { width: 480, height: 270 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /boats|סירות|נכשל/.test(m.text()))) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${server.url}?test&keys&tod=${arg('tod', '12')}&rq=${arg('q', 'low')}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  const ev = (f, a) => page.evaluate(f, a);
  const step = (k) => ev((q) => { const T = window.__TC3D; for (let i = 0; i < q; i += 30) T.stepOnly(Math.min(30, q - i)); }, k);
  const tap = async (code) => { await page.keyboard.down(code); await step(2); await page.keyboard.up(code); await step(2); };
  const hold = async (codes, k) => { for (const c of codes) await page.keyboard.down(c); await step(k); for (const c of codes) await page.keyboard.up(c); await step(1); };
  const st = () => ev(() => { const T = window.__TC3D, P = T.api('player'), B = T.api('boats'), V = T.api('vehicles'), p = P.position(), vid = P.vehicle(); const pr = document.querySelector('.phone-wrap.on'); return { mode: P.mode(), x: p.x, y: p.y, z: p.z, h: p.heading, vid, v: vid ? V.get(vid) : null, money: T.api('economy').money(), owned: B.owned(), phone: !!pr, text: pr ? pr.innerText : '' }; });
  const at = (x, z, h) => ev(([a, b, c]) => { const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'foot') P.exit(true); P.teleport(a, b, c); T.stepOnly(60); }, [x, z, h]);
  const click = async (id) => { const done = await ev((i) => { const b = [...document.querySelectorAll('.phone-wrap.on button')].find((q) => q.dataset.id === i || q.innerText.trim().startsWith(i)); if (!b) return false; b.click(); return true; }, id); await page.waitForTimeout(90); await step(4); return done; };
  const shot = async (name) => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await ev(() => window.__TC3D.step(1)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 80 }); };
  const hurry = (k) => ev((q) => { const T = window.__TC3D; T.api('boats').hurry(q); T.stepOnly(20); }, k);
  const give = (v) => ev((q) => window.__TC3D.api('economy').add(q, 'test'), v);
  const showB = (id) => SHOW.find((b) => b.model === id);

  if (only.includes('shop')) {
    await at(934, 1050, -Math.PI / 2);
    await hold(['KeyW', 'ShiftLeft'], 60 * 14);
    let s = await st();
    ok('הולכים במקשים מהיבשה לאורך כל המזח', s.x < 870 && s.y > 1.5 && Math.abs(s.z - 1050) < 2.4, { x: +s.x.toFixed(1), y: +s.y.toFixed(2), z: +s.z.toFixed(1) });
    // על האצבע ובחזרה
    const f = BERTHS[4].finger, fx = (f.x0 + f.x1) / 2;
    await at(fx, 1048.6, 0); await hold(['KeyW'], 200); const a = await st(); await hold(['KeyS'], 330); const b = await st();
    ok('הולכים על האצבע אל המים, לא נופלים, וחוזרים', a.z < PIER.z0 - 2 && a.y > 1 && b.y > 1, `z ${a.z.toFixed(1)} → ${b.z.toFixed(1)}, גובה ${a.y.toFixed(2)}`);
    await at(showB('M-650').x, 1051.7, Math.PI);
    await tap('KeyE'); s = await st();
    ok('E על סירה למכירה — לא עולים', s.mode === 'foot');
    await tap('KeyF'); s = await st();
    // המסך הגדול של הרכבים (boats/shop.js → ui.carHall): הדגם שלידו מסומן, שלושה צבעים, מחיר; הצילומים עצמם — tests/ui/hall_sales.mjs
    const big = () => ev(() => window.__TC3D.state().ui.hall); await page.waitForTimeout(400); let g = await big();
    const nLooks = await ev(() => document.querySelectorAll('.ch-look').length);
    ok('F פותח את הדגם שלידו במסך הגדול: שלושה צבעים ומחיר', !s.phone && g && g.cur && g.cur.name === 'חץ 650' && g.cur.price === 11000 && nLooks === 3, g && JSON.stringify(g.cur) + ' ' + nLooks);
    await shot('01_shop_model');
    ok('בלי כסף — אי אפשר לקנות', g && g.buy.includes('אין מספיק'), g && g.buy); await tap('KeyF'); s = await st(); ok('ו-F לא קונה', !s.owned.length);
    ok('כל 12 הדגמים במסך אחד', g && g.all === 12, g && g.ids.join(','));
    await tap('KeyV'); await step(5); await page.waitForTimeout(150); s = await st();
    ok('V, "לראות במזח" — הסירה עצמה, עם הטלפון', s.phone && s.text.includes('חץ 650') && s.text.includes('11,000'), s.text.slice(0, 60).replace(/\n/g, ' | '));
    await give(150000); await step(10); await page.waitForTimeout(120);
    await click('sw_#1d1f22#f2c230');
    const col = await ev((m) => { const T = window.__TC3D, id = T.api('boats').vehicleOf('show:' + m); return id ? T.api('vehicles').get(id).type : null; }, 'M-650');
    ok('הצבע שנבחר מופיע על הסירה האמיתית', col === 'boat_m650');
    ok('לוחצים "לנסות בים"', await click('לנסות'));
    s = await st();
    ok('בניסיון: יושבים בסירה, התפריט נסגר', s.mode === 'drive' && s.v && s.v.type === 'boat_m650' && !s.phone);
    const z0 = s.z; await hold(['KeyW'], 150); s = await st();
    ok('W — הסירה יוצאת מהמקום לים', s.z - z0 > 8 && s.v && s.v.kmh > 15, `${(s.z - z0).toFixed(0)} מ׳, ${s.v && s.v.kmh} קמ״ש`);
    await shot('02_try');
    await ev(() => window.__TC3D.api('boats').hurryTry(4)); await step(60 * 5); s = await st();
    ok('הזמן נגמר — חוזרים למזח ברגל, והסירה במקומה', s.mode === 'foot' && Math.abs(s.x - showB('M-650').x) < 3 && s.y > 1.5, { x: +s.x.toFixed(1), z: +s.z.toFixed(1) });
    await at(showB('F-600').x, 1051.7, Math.PI); await tap('KeyF'); await step(4);
    const m0 = (await st()).money; await tap('KeyF'); await step(4); s = await st(); // מעל ₪5,000 המסך שואל "בטוח?", ועוד F מאשר
    if (s.money === m0) { ok('קנייה גדולה: שואלים לפני שמשלמים', !s.owned.length); await tap('KeyF'); s = await st(); }
    ok('קנייה: הכסף ירד במחיר של הקטלוג, והסירה בדרך', m0 - s.money === 6800 && s.owned.length === 1 && s.owned[0].at === 'way', s.owned[0] && s.owned[0].at);
    await step(60 * 3); await shot('02b_arrives'); await hurry(90); s = await st();
    const o = s.owned[0], q = o && berthPose(BERTHS.find((b) => b.n === o.berth), 6), v = o && o.vid ? await ev((i) => window.__TC3D.api('vehicles').get(i), o.vid) : null;
    ok('הסירה הגיעה מהים ועוגנת במקום שלה', o && o.at === 'berth' && v && Math.hypot(v.x - q.x, v.z - q.z) < 0.6, v && { x: +v.x.toFixed(1), z: +v.z.toFixed(1), berth: o.berth });
    const bob = await ev((i) => { const T = window.__TC3D, V = T.api('vehicles'), O = V.object3d(i), ys = [], rs = []; for (let k = 0; k < 40; k++) { T.stepOnly(12); T.step(1); ys.push(O.position.y); rs.push(O.rotation.z); } return [Math.max(...ys) - Math.min(...ys), Math.max(...rs) - Math.min(...rs)]; }, o.vid);
    ok('במעגן היא מתנודדת על הגל', bob[0] > 0.02 && bob[0] < 1 && bob[1] > 0.004, bob.map((x) => +x.toFixed(3)));
  }

  if (only.includes('sail')) {
    await ev(() => { const T = window.__TC3D, B = T.api('boats'); T.api('economy').add(120000, 'test'); if (!B.owned().length) B.buy('M-600', 0); T.api('fishing').grantLicence('BOAT-B'); B.hurry(100); T.stepOnly(90); }); // בלי רישיון סירה היא נעולה — tests/fishing/boat_licence.mjs
    const b = BERTHS.find((q) => q.n === 4);
    await at(b.x, PIER.z0 + 0.7, 0);
    const o = (await st()).owned[0]; await tap('KeyE');
    let s = await st();
    ok('E מהמזח — עולים לסירה שלך', s.mode === 'drive' && s.vid === o.vid, s.mode);
    await hold(['KeyW'], 130); s = await st();
    ok('W — יוצאים מהמעגן ישר, בלי להיתקע באצבעות', s.z < PIER.z0 - 9 && s.v && s.v.kmh > 15, `z ${s.z.toFixed(1)}, ${s.v && s.v.kmh} קמ״ש`);
    const h0 = s.h; await hold(['KeyA'], 100); s = await st();
    ok('A — פונים שמאלה', Math.sin(s.h - h0) < -0.12, (s.h - h0).toFixed(2));
    await ev((v) => window.__TC3D.api('vehicles').teleport(v, { x: 680, z: 1400, heading: Math.PI }), o.vid);
    for (const c of ['KeyW']) await page.keyboard.down(c);
    await step(60 * 12); s = await st(); await shot('03_sea'); await page.keyboard.up('KeyW');
    const kmh = s.v ? s.v.kmh : 0, tm = await ev((v) => window.__TC3D.api('vehicles').telemetry(v), o.vid);
    ok('ים פתוח: מגיעים למהירות של הקטלוג', kmh > o.stats.kmh * 0.85 && kmh < o.stats.kmh * 1.15, `${kmh} מתוך ${o.stats.kmh} קמ״ש`);
    ok('הסירה על המים, לא מתהפכת', s.y > -1.2 && s.y < 1.6, `y ${s.y.toFixed(2)} ${tm && tm.inWater ? '' : ''}`);
    ok('הדלק יורד', s.owned[0].fuel < o.tank, `${s.owned[0].fuel}/${o.tank}`);
    await tap('KeyE'); s = await st(); ok('E בלב ים — לא יורדים', s.mode === 'drive');
    // חוזרים: מציבים בפתח המעגן, מאטים ולוחצים E
    await ev(([v, x]) => { const T = window.__TC3D; T.api('vehicles').teleport(v, { x: x + 1.2, z: 1034, heading: Math.PI }); T.stepOnly(20); }, [o.vid, b.x]);
    await hold(['KeyW'], 60); await hold(['KeyS'], 40); await tap('KeyE'); s = await st();
    ok('E ליד המעגן — יוסף על המזח או על האצבע', s.mode === 'foot' && s.y > 1, { x: +s.x.toFixed(1), y: +s.y.toFixed(2), z: +s.z.toFixed(1) });
    await step(120); await hurry(80); s = await st();
    const v = await ev((i) => window.__TC3D.api('vehicles').get(window.__TC3D.api('boats').vehicleOf(i)), o.id), q = berthPose(b, MOD[o.model].len);
    ok('איש המעגן קשר אותה במקום שלה', s.owned[0].at === 'berth' && v && Math.hypot(v.x - q.x, v.z - q.z) < 0.6, v && { x: +v.x.toFixed(1), z: +v.z.toFixed(1) });
    // תדלוק, שדרוג וצבע בתפריט
    await at(b.x, PIER.z0 + 0.7, 0); await tap('KeyF'); s = await st();
    ok('F ליד הסירה שלך — התפריט שלה', s.phone && s.text.includes('שדרוגים'), s.text.slice(0, 50).replace(/\n/g, ' | '));
    await shot('04_mine');
    if (await click('למלא דלק')) { s = await st(); ok('תדלוק ממלא את המיכל', s.owned[0].fuel === s.owned[0].tank); } else ok('תדלוק ממלא את המיכל', false, 'אין כפתור');
    await click('up_engine'); const c0 = (await st()).money; await click('להתקין'); s = await st();
    ok('שדרוג מנוע הוזמן ושולם', c0 - s.money === upPrice(MOD[o.model], 'engine', 1) && s.owned[0].at === 'work', s.owned[0].at);
    await step(60 * 5); await shot('05_work');
    const lift = await ev((i) => (window.__TC3D.api('vehicles').get(window.__TC3D.api('boats').vehicleOf(i)) || {}).y || 0, o.id);
    ok('בזמן העבודה הסירה מורמת מהמים', lift > 1.2, lift.toFixed(2));
    await tap('KeyF'); await tap('KeyE'); s = await st(); ok('אי אפשר לעלות עליה באמצע העבודה', s.mode === 'foot');
    await hurry(40); s = await st();
    ok('העבודה הסתיימה: מנוע דרגה 1, מהירות גבוהה יותר', s.owned[0].up.engine === 1 && s.owned[0].at === 'berth' && s.owned[0].stats.kmh > o.stats.kmh, `${o.stats.kmh} → ${s.owned[0].stats.kmh} קמ״ש`);
    // נגמר הדלק באמצע הים
    await tap('KeyE'); await ev(() => { const T = window.__TC3D, v = T.api('player').vehicle(); T.api('vehicles').teleport(v, { x: 690, z: 1300, heading: 0 }); T.api('boats').drain(); T.stepOnly(30); });
    await tap('KeyF'); await step(60); s = await st();
    ok('נגמר הדלק: F — הגרירה מחזירה למזח', s.mode === 'foot' && Math.abs(s.x - b.x) < 4 && s.owned[0].fuel > 0, { x: +s.x.toFixed(1), z: +s.z.toFixed(1), fuel: s.owned[0].fuel });
  }

  if (only.includes('keep')) {
    const r = await ev(() => {
      const T = window.__TC3D, B = T.api('boats'), C = T.api('core'); T.api('economy').add(200000, 'test');
      const old = B.owned().map((b) => b.id); const y = B.buy('Y-60', 1), j = B.buy('J-180', 0); B.hurry(120); T.stepOnly(30);
      const a = JSON.stringify(B.owned().map((b) => [b.id, b.model, b.name, b.berth, b.lv, b.up])); C.save('slot3'); B.sell(j.id); T.stepOnly(30); const mid = B.owned().length;
      C.load('slot3'); T.stepOnly(60); const b2 = JSON.stringify(B.owned().map((b) => [b.id, b.model, b.name, b.berth, b.lv, b.up]));
      return { old, y, j, same: a === b2, mid, n: B.owned().length };
    });
    ok('שמירה וטעינה: אותן סירות, שמות, מקומות וצבעים', r.same && r.mid === r.n - 1, r);
    const z = await ev(() => {
      const T = window.__TC3D, B = T.api('boats'), P = T.api('player'), V = T.api('vehicles'), C = T.api('core'), y = B.owned().find((b) => b.model === 'Y-60');
      if (P.mode() !== 'foot') P.exit(true); P.teleport(866, 1048.4, 0); T.stepOnly(60); P.enter(B.vehicleOf(y.id), true); V.teleport(B.vehicleOf(y.id), { x: 680, z: 1400, heading: 0 }); T.stepOnly(60); C.save('slot3'); C.load('slot3'); T.stepOnly(60);
      const vid = P.vehicle(), b = B.owned().find((q) => q.id === y.id), n = V.list().filter((v) => v.type === 'boat_y60').length; return { mode: P.mode(), t: vid && V.get(vid).type, own: B.boatOf(vid), at: b.at, n };
    });
    ok('נשמר באמצע השיט: אחרי הטעינה יושבים בסירה שלך, בלי כפילות', z.mode === 'drive' && z.t === 'boat_y60' && z.own && z.own.kind === 'mine' && z.at === 'sail', z);
    // בלב ים לא יורדים (exit מסרב), ו-teleport בנהיגה מזיז את הסירה: קודם מביאים אותה לכניסה למעגן ומעגינים, אחרת היאכטה מונחת על המזח ונסחפת
    const g = await ev(() => { const T = window.__TC3D, B = T.api('boats'), P = T.api('player'); B.dock(B.boatOf(P.vehicle()).id); T.stepOnly(60); P.teleport(856.9, 1048.6, 0); const k = B.guest(1, { model: 'F-600', name: 'שחף', lock: 'קודם משלמים' }); T.stepOnly(60); const vid = B.vehicleOf('guest1'); return { k, vid, gear: B.gear(vid), of: B.boatOf(vid), lock: T.api('vehicles').moored(vid) }; });
    ok('מעגן אורח ל"שחף" (החוזה למכונה 85)', g.k === 'guest1' && g.vid && g.of.name === 'שחף' && g.gear.rods.length === 1 && g.lock.lock === 'קודם משלמים', g.of);
  }
  // אחרי E החוצה — מכל סוג סירה — יוסף עומד תוך חצי שנייה (30 פריימים), ולא נשאר בישיבה עם ידיים על הגה.
  // ישיבה/עמידה — לפי הרגליים (ירך ושוק). בידיים יש בעמידה גם תנועות סרק (מביט בשעון, משלב ידיים): שם צריך להגיע למנוחה, תוך 5 שניות
  if (only.includes('pose')) {
    await at(845, 1048.3, 0);
    await ev(() => {
      const T = window.__TC3D; let sk = null;
      T.api('render').scene().traverse((o) => { if (!o.isSkinnedMesh || sk) return; for (let q = o; q; q = q.parent) if (/npc|ped/.test(q.name)) return; sk = o; });
      const part = (re) => () => sk.skeleton.bones.filter((b) => re.test(b.name)).map((b) => b.quaternion.toArray()), legs = part(/thigh|shin/i), arms = part(/arm/i);
      const diff = (a, b) => Math.max(...a.map((v, i) => 2 * Math.acos(Math.min(1, Math.abs(v.reduce((m, x, k) => m + x * b[i][k], 0))))));
      const frames = (n) => { for (let i = 0; i < n; i++) T.step(1); }, L = [], A = [];
      frames(60); for (let i = 0; i < 20; i++) { frames(30); L.push(legs()); A.push(arms()); }
      const mid = (S) => S.map((a) => [S.reduce((m, b) => m + diff(a, b), 0), a]).sort((p, q) => p[0] - q[0])[0][1]; // התנוחה השכיחה, לא תנועת סרק
      const rl = mid(L), ra = mid(A);
      window.__pose = { frames, legs: () => diff(rl, legs()), arms: () => diff(ra, arms()) };
    });
    const res = [];
    for (const m of MODELS) {
      const sit = await ev((id) => { const T = window.__TC3D, P = T.api('player'), v = T.api('boats').spawn(id, { x: 845, z: 1040, heading: 0 }); window.__pv = v; P.teleport(845, 1048.3, 0); P.enter(v, true); window.__pose.frames(45); return window.__pose.legs(); }, m.id);
      await page.keyboard.down('KeyE'); await ev(() => window.__pose.frames(1)); await page.keyboard.up('KeyE');
      const r = await ev(() => { const T = window.__TC3D, q = window.__pose; q.frames(29); const legs = q.legs(), y = T.api('player').position().y, mode = T.api('player').mode(); let arms = q.arms(); for (let i = 0; i < 27 && arms > 0.3; i++) { q.frames(10); arms = Math.min(arms, q.arms()); } T.api('vehicles').despawn(window.__pv); return { legs, arms, y, mode }; });
      res.push([m.id, sit, r.legs, r.arms, r.mode, r.y]);
    }
    ok('אחרי E מכל 12 סוגי הסירות: עומד תוך חצי שנייה, הידיים במנוחה, והרגליים על עץ ולא במים', res.every(([, a, l, h, mode, y]) => a > 0.6 && l < 0.35 && h < 0.3 && mode === 'foot' && y > 1.1), res.map(([id, a, l, h]) => [id, a.toFixed(2), l.toFixed(2), h.toFixed(2)].join(' ')).join(' · '));
  }
  ok('אין שגיאות', !errs.length, errs.slice(0, 4));
  await browser.close(); server.close && server.close();
}
console.log(bad ? `\nנכשלו ${bad} מתוך ${n}` : `\nהכול עבר (${n} בדיקות)`);
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// בדיקה ממוקדת לתיקוני פרקים 4–6 (סבב 3, docs/FIX_ch4-6_r3.md) במשחק המשולב (?test):
// א) m19: הולכים ברגל על הרציף אל הדולפין ונכנסים ב-F · ב) m24: ג׳יפ באי, גדעון מחכה עד שמתקרבים ·
// ג) m23: "נסה שוב" בשלב הסירה — במים, בסירה · ד) m20: G ביבשה מעלה לסירה (לא מקפיץ מכונית לים) ·
// ה) m30.s3: הקטע המצולם קודם, השיחה אחריו; האלומה רק אחרי ההדלקה.
// שימוש: node tests/missions/fix_ch46.mjs [--no-build] [--headed]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';

const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(server.url + '?test&rstill');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
const ev = (fn, a) => page.evaluate(fn, a);
const step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
const S = () => ev(() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world');
  const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
  return { a: M.active(), p: { x: p.x, y: p.y, z: p.z }, vid, kind: v ? (V.spec(v.type) || {}).kind : null, vtype: v ? v.type : null, water: W.isWater(p.x, p.z), retry: T.state().missions.retry };
});
// ניקוי בין התרחישים: בלי משימה, ברגל, במקום
async function reset(x, z, heading = 0) {
  await ev(([x, z, h]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player');
    if (M.active()) M.abort();
    // גם מסירה באמצע הים (אחרי m20): קודם יוסף נשאר בדולפין, וכל התרחיש שאחריו רץ על הים
    { const v = P.vehicle(); if (v) { P.exit(); T.step(60); if (P.vehicle()) { T.api('vehicles').despawn(v); T.step(30); } } }
    T.step(30);
    P.teleport(x, z, h);
    T.step(10);
  }, [x, z, heading]);
}

// ---------- א) m19: הרציף והדולפין ----------
{
  await reset(950, 1185, -Math.PI / 2);
  await ev(() => { const M = window.__TC3D.api('missions'); M.start('m19', { force: true, from: 3 }); window.__TC3D.step(30); });
  const boat = await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), a = T.api('missions').active(); const t = a && a.target; const id = t && V.nearest(t.x, t.z, 6); const v = id && V.get(id); return v ? { id, x: v.x, z: v.z, type: v.type, water: T.api('world').isWater(v.x, v.z), deckNear: T.api('world').deckAt(v.x, v.z + 4.2) ?? T.api('world').deckAt(v.x, v.z - 4.2) } : null; });
  ok('m19.s3: הדולפין צמוד לרציף, במים', boat && boat.water && boat.deckNear != null, JSON.stringify(boat));
  // הליכה אמיתית במקשים: מערבה מהחוף אל הדק (x<936), לאורך הרציף
  await ev(() => { const T = window.__TC3D; T.api('player').teleport(950, 1184.6, -Math.PI / 2); T.step(5); });
  let s = await S();
  await ev(() => window.__TC3D.input.hold('up'));
  for (let k = 0; k < 700 && boat && s.p.x - boat.x > 1.5; k++) { await step(4); s = await S(); }
  // פונים אל הסירה (ירכתיים אל הדק) וניגשים לשפה
  if (boat) await ev((b) => { const T = window.__TC3D, P = T.api('player'), p = P.position(); P.teleport(p.x, p.z, Math.atan2(b.x - p.x, -(b.z - p.z))); }, boat);
  await step(70);
  await ev(() => window.__TC3D.input.release('up'));
  await step(20);
  s = await S();
  const dBoat = boat ? Math.hypot(s.p.x - boat.x, s.p.z - boat.z) : 99;
  ok('m19.s3: הליכה על הרציף מגיעה לדולפין (< 5 מ\')', dBoat < 5 && s.p.x < 936, `x=${s.p.x.toFixed(1)} y=${s.p.y.toFixed(2)} מרחק=${dBoat.toFixed(1)}`);
  ok('m19.s3: עומדים על הדק (לא במים)', s.p.y > 1.2, 'y=' + s.p.y.toFixed(2));
  await ev(() => window.__TC3D.input.tap('use'));
  await step(60);
  s = await S();
  ok('m19.s3: F נכנס לדולפין', s.kind === 'boat' && boat && s.vid === boat.id, JSON.stringify({ vid: s.vid, kind: s.kind, need: s.a && s.a.need }));
}

// ---------- ב) m24: הג׳יפ ומרדף שמחכה ----------
{
  await reset(505, 1858);
  await ev(() => { const M = window.__TC3D.api('missions'); M.start('m24', { force: true, from: 0 }); window.__TC3D.step(30); M.advance && 0; });
  // הפתיח לא חוסם (השלב הראשון לא שיחה)
  let s = await S();
  const jeep = await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), a = T.api('missions').active(); const t = a && a.target; const id = t && V.nearest(t.x, t.z, 6); const v = id && V.get(id); return v ? { id, type: v.type, x: v.x, z: v.z } : null; });
  ok('m24.s1: יש ג׳יפ של הנמל ליד השחקן באי', s.a && s.a.need === 'role' && jeep && jeep.type === 'jeep' && Math.hypot(jeep.x - s.p.x, jeep.z - s.p.z) < 60, JSON.stringify({ need: s.a && s.a.need, obj: s.a && s.a.objective, jeep }));
  // שלב המרדף, השחקן בג׳יפ רחוק (~400 מ') — גדעון מחכה ולא נכשלים
  await ev((jid) => { const T = window.__TC3D, P = T.api('player'); P.enter(jid); T.step(30); T.api('vehicles').teleport(jid, { x: 509, z: 1852, heading: 0 }); T.step(10); T.api('missions').start('m24', { force: true, from: 2 }); T.step(10); }, jeep && jeep.id);
  const g0 = await ev(() => { const T = window.__TC3D, V = T.api('vehicles'); const ids = V.list ? V.list() : []; return T.state().missions; });
  const gpos = () => ev(() => { const T = window.__TC3D, V = T.api('vehicles'); const a = T.api('missions').active(); const t = a && a.target; return t ? { x: t.x, z: t.z, obj: a.objective, need: a.need } : null; });
  const p1 = await gpos();
  await step(60 * 15);
  const p2 = await gpos();
  s = await S();
  ok('m24.s3: גדעון מחכה כשהשחקן רחוק (15 שנ\', בלי כישלון)', p1 && p2 && s.a && s.a.id === 'm24' && Math.hypot(p2.x - p1.x, p2.z - p1.z) < 3, JSON.stringify({ p1, p2, retry: s.retry }));
  ok('m24.s3: גדעון מתחיל על דרך המגדלור', p1 && Math.hypot(p1.x - 273, p1.z - 2140) < 60, JSON.stringify(p1));
  // מתקרבים — הוא יוצא לדרך
  await ev((p) => { const T = window.__TC3D; T.api('vehicles').teleport(T.api('player').vehicle(), { x: p.x - 60, z: p.z - 60, heading: 0 }); T.step(10); }, p1 || { x: 273, z: 2140 });
  await step(60 * 6);
  const p3 = await gpos();
  ok('m24.s3: מתקרבים — גדעון יוצא לדרך', p1 && p3 && Math.hypot(p3.x - p1.x, p3.z - p1.z) > 20, JSON.stringify(p3));
  void g0;
}

// ---------- ג) m23: נסה שוב בשלב הסירה ----------
{
  await reset(960, 1180);
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); M.start('m23', { force: true, from: 1 }); T.step(30); });
  const blk = await ev(() => { const V = window.__TC3D.api('vehicles'); let n = 0; for (const [dz] of [[-6], [0], [6]]) { const id = V.nearest(926, 2040 + dz, 3); const v = id && V.get(id); if (v && v.type === 'police') n++; } return n; });
  ok('m23: מחסום ניידות על גשר האי ("הגשר סגור")', blk >= 2, 'ניידות: ' + blk);
  // נכנסים לסירה, שטים קצת, ונכשלים (נזק בסערה)
  await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), a = T.api('missions').active(); const t = a && a.target; const id = t && V.nearest(t.x, t.z, 6); if (id) T.api('player').enter(id); T.step(30); const vid = T.api('player').vehicle(); if (vid) V.teleport(vid, { x: 760, z: 1500, heading: 3.6 }); T.step(30); T.api('missions').fail('damage'); T.step(30); });
  let s = await S();
  ok('m23.s2: נכשלו — יש "נסה שוב"', !s.a && s.retry, JSON.stringify(s.retry));
  await ev(() => { const T = window.__TC3D; T.api('missions').trigger('retry'); T.step(60); });
  s = await S();
  ok('m23.s2: אחרי "נסה שוב" — בסירה, במים (לא על הכביש)', s.a && s.a.id === 'm23' && s.kind === 'boat' && s.water, JSON.stringify({ a: s.a && s.a.stepId, need: s.a && s.a.need, p: s.p, kind: s.kind, water: s.water }));
}

// ---------- ד) m20: G ביבשה במירוץ הסירות ----------
{
  await reset(1414, 2195);
  await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.spawn('minivan', { x: 1414, z: 2195, heading: 0 }, { driver: 'none' }); P.enter(id); T.step(240); /* עד שהוא יושב ברכב */ T.api('missions').start('m20', { force: true, from: 0 }); T.step(30); });
  // שיחת הפתיחה קודם; ואז G
  await ev(() => { const T = window.__TC3D, M = T.api('missions'); for (let i = 0; i < 90 && M.active() && M.active().intro; i++) T.step(20); T.step(20); T.input.tap('mission'); T.step(90); });
  { const s0 = await S(); ok('m20.s0: G — קופצים לכניסה של המרינה, ביבשה', s0.a && s0.a.stepId === 'm20.s0' && !s0.water && Math.hypot(s0.p.x - 975, s0.p.z - 1180) < 160, JSON.stringify({ p: s0.p, a: s0.a, retry: s0.retry })); }
  await reset(1414, 2195);
  await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.spawn('minivan', { x: 1414, z: 2195, heading: 0 }, { driver: 'none' }); P.enter(id); T.step(60); T.api('missions').start('m20', { force: true, from: 1 }); T.step(30); });
  const car = await ev(() => window.__TC3D.api('player').vehicle());
  await ev(() => { const T = window.__TC3D; T.input.tap('mission'); T.step(60); });
  let s = await S();
  const carPos = await ev((id) => { const T = window.__TC3D, v = T.api('vehicles').get(id); return v ? { x: v.x, y: v.y, z: v.z, water: T.api('world').isWater(v.x, v.z) } : null; }, car);
  ok('m20.s1: G ביבשה — עלית לדולפין (לא מכונית בים)', s.kind === 'boat' && carPos && !carPos.water, JSON.stringify({ kind: s.kind, vtype: s.vtype, car: carPos }));
  await ev(() => { const T = window.__TC3D; T.input.tap('mission'); T.step(60); });
  s = await S();
  ok('m20.s1: G שוב — הסירה במים, בטווח הפלגה מקו הזינוק', s.kind === 'boat' && s.water && s.a && s.a.target && Math.hypot(s.a.target.x - s.p.x, s.a.target.z - s.p.z) < 1200, JSON.stringify({ p: s.p, t: s.a && s.a.target })); // עד 1200 מ' שטים; רחוק מזה G מקפיץ
}

// ---------- ו) m17: ממשיכים מעקב מרחוק (באג הבעלים) ----------
{
  await reset(1414, 2195);
  await ev(() => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.spawn('sedan', { x: 1414, z: 2195, heading: 0 }, { driver: 'none' }); P.enter(id); T.step(30); T.api('missions').start('m17', { force: true, from: 1 }); T.step(60 * 20); });
  let s = await S();
  const d0 = s.a && s.a.target ? Math.hypot(s.a.target.x - s.p.x, s.a.target.z - s.p.z) : 0;
  ok('m17.s2 מרחוק: אין כישלון אחרי 20 שנ׳, ההנחיה "סע אל המשאית"', s.a && s.a.id === 'm17' && /סע אל/.test(s.a.objective) && d0 > 500, JSON.stringify({ obj: s.a && s.a.objective, d0: Math.round(d0), retry: s.retry }));
  // מגיעים — המעקב מתחיל; מתרחקים — "איבדת אותו" (lost), והשורה המושמעת היא m17.15 ולא "הוא ראה אותך" (m17.09)
  const seq0 = await ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
  await ev(() => { const T = window.__TC3D, a = T.api('missions').active(), V = T.api('vehicles'); const t = a.target; V.teleport(T.api('player').vehicle(), { x: t.x + 60, z: t.z, heading: 0 }); T.step(60 * 3); });
  s = await S();
  const started = s.a && !/סע אל/.test(s.a.objective);
  await ev(() => { const T = window.__TC3D, V = T.api('vehicles'); V.teleport(T.api('player').vehicle(), { x: 1414, z: 2195, heading: 0 }); T.step(60 * 33); }); // 30 שנ' לחזור לטווח (RULES.back), עם ספירה על המסך
  const evs = await ev((q) => window.__TC3D.events(400).filter((e) => e.seq > q && (e.type === 'mission:failed' || /voice|comms|line/.test(e.type))).map((e) => ({ t: e.type, p: e.payload })), seq0);
  const fail = evs.find((e) => e.t === 'mission:failed');
  const lines = JSON.stringify(evs.filter((e) => e.t !== 'mission:failed'));
  ok('m17.s2: כשמגיעים המעקב מתחיל', started, s.a && s.a.objective);
  ok('m17.s2: התרחקות → כישלון "איבדת אותו" (lost)', fail && fail.p.code === 'lost', JSON.stringify(fail));
  ok('m17.s2: לא נשמעת "הוא ראה אותך" בכישלון מרחק', !/m17\.09/.test(lines), lines.slice(0, 300));
}

// ---------- ה) m30.s3: הדלקת המגדלור (במה: נכנסים בהליכה, מחזיקים את הידית, ורק אז האור) ----------
{
  await reset(215, 2050);
  const look = () => ev(() => { const T = window.__TC3D, M = T.api('missions'); return { lit: !!M.flag('lighthouse_lit'), a: M.active(), credits: !!document.querySelector('.tc-credits') }; });
  await ev(() => { const T = window.__TC3D; T.api('missions').start('m30', { force: true, from: 2 }); T.step(20); T.api('missions').trigger('E'); T.step(60); });
  const far = await look();
  // אל הדלת, ואז אל הידית (לפי הסימון של המשימה), ומחזיקים את F
  const inn = await ev(async () => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), RM = T.api('city').rooms(); let o = '';
    for (let i = 0; i < 300; i++) { const a = M.active(), t = a && a.target; o = a && a.objective; if (RM.inside() && !t) break; // החדר נטען בזמן אמת
      if (t) { P.teleport(t.x, t.z, P.position().heading); if (!RM.inside() && /היכנס/.test(o) && RM.state() === 'out') RM.enter('lighthouse', { force: true }); } T.step(10); await new Promise((r) => setTimeout(r, 40)); }
    T.input.hold('action'); T.step(60 * 2); return { o, a: M.active() && M.active().objective }; });
  ok('m30.s3: נכנסים למגדלור ומגיעים אל הידית', !/היכנס/.test(inn.o || ''), JSON.stringify(inn));
  const pull = await look();
  await step(60 * 5); await ev(() => window.__TC3D.input.release('action')); await step(60 * 4);
  const lit = await look();
  ok('m30.s3: E מבחוץ לא מדליק; היעד — הדלת', !far.lit && far.a && !!far.a.target, JSON.stringify(far));
  ok('m30.s3: באמצע המשיכה האור עוד כבוי', !pull.lit, JSON.stringify(pull));
  ok('m30.s3: אחרי הידית — הדגל דלוק והסיום רץ', lit.lit && lit.a && lit.a.stepId === 'm30.s3', JSON.stringify(lit));
  for (let i = 0; i < 6; i++) { await ev(() => { window.__TC3D.api('missions').trigger('skip'); window.__TC3D.step(30); }); await page.waitForTimeout(250); }
  const end = await look(), ctl = await ev(() => { window.__TC3D.step(30); return window.__TC3D.api('player').controlEnabled(); });
  await page.waitForTimeout(1500);
  ok('m30.s3: דילוג — המשימה נגמרת, השליטה חוזרת והכתוביות לא נשארות', !end.a && ctl && !(await look()).credits, JSON.stringify(end));
}

ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
await server.close?.();
const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} עברו`);
process.exit(bad.length ? 1 : 0);

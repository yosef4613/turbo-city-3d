#!/usr/bin/env node
// הים העמוק במקשים אמיתיים, בדפדפן: צריך בנייה מוכנה (dist או TC3D_DIST). כל תרחיש — דף אחד, עד דקה.
//   node tests/fishing/sea.mjs [trip|helm|deep|storm|exam|save|rocks|own …] [--models F-600,Y-46 …] [--shots <תיקייה>] [--q low|medium|high]     בלי שם — הכול, בזה אחר זה
// rocks — מפליגים לשובר הגלים, יורדים, דגים מהאבנים, שמירה וטעינה, וחוזרים לסירה ולמרינה · trip — שוכרים, עולים בהליכה, מפליגים, תופסים, חוזרים ויורדים · helm — יוסף נוהג ועוצר לדוג · deep — "אלבטרוס" בלילה, חכת עומק
// חשמלית וגאף · storm — סערה קורעת את החוט וחוזרים · exam — מבחן הסירה, ארבעה שערים · save — שמירה בלב ים וטעינה · own — דיג מהסירות של חנות הסירות (r5-boats)
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
if (opt('--shots')) process.env.TC3D_SHOTS = path.resolve(opt('--shots'));
const { start, ROOT } = await import('../qa/world/lib.mjs');
const ALL = ['rocks', 'trip', 'helm', 'deep', 'storm', 'exam', 'save', 'own'], want = argv.filter((a) => ALL.includes(a)), run = want.length ? want : ALL, QL = opt('--q', 'low'), shots = !!opt('--shots');
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fishing/sea.json'), 'utf8'));
let bad = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); return !!c; };
const J = JSON.stringify;

async function boot(z, { hour = 10, money = 5000, lic = true } = {}) {
  const g = await start({ view: [1280, 720], quality: QL, query: shots ? '&rq=' + QL : '' }) /* rq — בענן רק הוא קובע באמת את האיכות */, SM = { width: 320, height: 180 }; await g.page.setViewportSize(SM);
  g.warn = []; g.page.on('console', (m) => { if (m.type() === 'warning' && /עוברת לגיבוי|הים העמוק|דיג/.test(m.text())) g.warn.push(m.text().slice(0, 300)); });
  g.step = (k = 1) => g.page.evaluate((c) => { const L = window.__TC3D.engine.loop; for (let i = 0; i < c; i += 10) L.step(Math.min(10, c - i), false); }, k); // בלי ציור — מהיר
  g.pic = async (name) => { if (!shots) return; await g.page.setViewportSize({ width: 1280, height: 720 }); await g.page.waitForTimeout(250); await g.step(1); await g.ev(() => window.__TC3D.render()); await g.shot(`${name}_${QL}`); await g.page.setViewportSize(SM); };
  g.snap = () => g.ev(() => { const s = window.__TC3D.api('fishing').sea(); return s ? s.snapshot() : null; });
  g.until = async (f, max = 6000, chunk = 20) => { let s = await g.snap(); for (let i = 0; i < max && !f(s); i += chunk) { await g.step(chunk); s = await g.snap(); } return s; };
  await g.ev(([z, hour, money, lic]) => { const T = window.__TC3D; T.setTime(hour); T.api('render').setWeather('clear', 0); const P = T.api('player'); P.exit(); T.stepOnly(150); P.teleport(846, z, -Math.PI / 2); T.api('economy').add(money, 'test'); if (lic) T.api('fishing').grantLicence('FISH-OFF'); return T.api('fishing').loadSea().then(() => 1); }, [z, hour, money, lic]);
  await g.step(150);
  g.money = () => g.ev(() => window.__TC3D.api('economy').money());
  g.board = async (digit) => { await g.tap('KeyF', 6); const a = (await g.snap()).asking; await g.tap('Digit' + digit, 10); const r = (await g.snap()).rental; await g.page.keyboard.down('KeyW'); await g.until((s) => s.at, 500, 10); await g.page.keyboard.up('KeyW'); await g.until((s) => s.asking || s.at === 'helm', 300, 10); return { a, r }; };
  g.sail = async (i) => { await g.tap('Digit' + (i + 1), 10); await g.until((s) => s.boats.some((b) => b.mode === 'route'), 900, 20); await g.step(200); await g.tap('KeyF', 60); return g.until((s) => s.at === 'spot', 9000, 60); }; // F — "לדלג אל הנקודה"
  // נשיכה ← מכה ← מאבק: מגלגלים כל עוד החוט לא באדום, ומטים נגד הדג
  g.fight = async (elec, pic) => {
    let s = await g.until((q) => q.phase === 'bite' || !q.phase, 7000, 10); if (s.phase !== 'bite') return s; await g.pic(pic + '_bite'); await g.page.keyboard.press('KeyF'); await g.step(8);
    let held = {}, seen = false; const key = async (k, v) => { if (!!held[k] !== v) { held[k] = v; await g.page.keyboard[v ? 'down' : 'up'](k); } };
    for (let i = 0; i < 700; i++) { s = await g.snap(); if (s.phase !== 'fight') break; if (!elec) await key('KeyF', s.T < 0.74); await key('KeyA', s.side > 0.4); await key('KeyD', s.side < -0.4); if (s.dist < 8 && !seen) { seen = true; await g.pic(pic + '_fight'); } await g.step(6); }
    for (const k of Object.keys(held)) await key(k, false); return s;
  };
  g.home = async () => { await g.until((s) => !s.phase, 900, 20); await g.step(70); await g.tap('KeyE', 10); const a = (await g.snap()).asking || []; await g.tap('Digit' + a.length, 20); await g.step(260); await g.tap('KeyF', 60); return g.until((s) => s.at === 'done', 12000, 60); };
  g.walk = async (x, z, max = 700) => { // הולכים אל נקודה במקשים, ביחס למצלמה
    const held = {}; const key = async (k, v) => { if (!!held[k] !== v) { held[k] = v; await g.page.keyboard[v ? 'down' : 'up'](k); } };
    for (let t = 0; t < max; t += 6) { const q = await g.ev(() => { const P = window.__TC3D.api('player'), p = P.position(), v = {}; if (P.viewInto) P.viewInto(v); return { x: p.x, z: p.z, yaw: v.yaw ?? p.heading, m: P.mode(), pup: P.puppetOn() }; }); const dx = x - q.x, dz = z - q.z; if (Math.hypot(dx, dz) < 0.7 || q.pup) break; const a = Math.atan2(dx, -dz) - q.yaw, f = Math.cos(a), r = Math.sin(a); await key('KeyW', f > 0.38); await key('KeyS', f < -0.38); await key('KeyD', r > 0.38); await key('KeyA', r < -0.38); await g.step(6); }
    for (const k of Object.keys(held)) await key(k, false); };
  g.ashore = async (at = 'done') => { for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyA', 'KeyD']) { await g.page.keyboard.down(k); await g.step(110); await g.page.keyboard.up(k); if ((await g.snap()).at !== at) break; } return g.until((s) => !s.at, 300, 10); };
  g.done = async () => { ok('בלי שגיאות', g.errors.length === 0 && g.warn.length === 0 && J(await g.ev(() => window.__TC3D.errors())) === '{}', [...g.errors, ...g.warn].slice(0, 2).join(' | ')); await g.end(); };
  return g;
}
const spotAt = (i) => D.spots[i];

const T = {
  // הסירות של חנות הסירות: כל דגם שיש לו ציוד דיג — עוצרים, F, תופסים, וחוזרים להגה
  async own() {
    const g = await boot(1140, { lic: false }), list = opt('--models', 'M-600').split(','), at = [764, 1494];
    await g.ev(() => window.__TC3D.api('economy').add(300000, 'test'));
    const get = (m, up) => g.ev(([m, up, at]) => { const T = window.__TC3D, B = T.api('boats'), V = T.api('vehicles'), P = T.api('player');
      if (P.mode() === 'drive') { const w = B.boatOf(P.vehicle()); if (w) B.dock(w.id); T.stepOnly(60); B.hurry(200); T.stepOnly(60); }
      let o = B.owned().find((q) => q.model === m); if (!o) { const r = B.buy(m, 0); if (!r.ok) return { err: r.reason }; B.hurry(200); T.stepOnly(40); o = B.owned().find((q) => q.model === m); }
      for (let i = o.up.fishing || 0; i < up; i++) { const r = B.order(o.id, 'fishing', i + 1); if (!r.ok) return { err: r.reason }; for (let k = 0; k < 30 && B.job(); k++) { B.hurry(100); T.stepOnly(40); } }
      { const q = B.berths().find((b) => b.n === o.berth); P.teleport(q.x, q.edge - q.side * 0.8, 0); } T.stepOnly(120); const vid = B.vehicleOf(o.id); if (!vid) return { err: 'אין רכב' }; P.enter(vid); T.stepOnly(90); if (P.mode() !== 'drive') return { err: 'לא עלה' };
      V.teleport(vid, { x: at[0], z: at[1], heading: Math.PI }); T.stepOnly(200); return { vid, up: B.boat(o.id).up.fishing || 0 }; }, [m, up, at]);
    const place = () => g.ev(() => document.body.innerText.includes('לדוג כאן'));
    for (const [i, m] of list.entries()) {
      if (i === 0 && m[0] === 'M') { await get(m, 0); await g.step(130); ok(m + ': בלי ציוד דיג אין "לדוג כאן"', !(await place())); }
      const r = await get(m, 1); await g.step(130); ok(`${m}: עם ציוד דיג — "לדוג כאן"`, !r.err && r.up >= 1 && (await place()), J(r)); if (r.err) continue;
      if (i === 0) { await g.tap('KeyF', 10); const s = await g.snap(); ok('בלי רישיון דיג עמוק — לא מתחילים', !s.at); if (s.asking) await g.tap('Digit2', 10); await g.ev(() => window.__TC3D.api('fishing').grantLicence('FISH-OFF')); await g.step(130); }
      await g.tap('KeyF', 20); let s = await g.snap(); ok(`${m}: F — עוצרים ובוחרים ציוד`, s.at === 'spot' && s.boat === 'own' && s.tackle, J(s.cfg)); await g.step(90);
      await g.tap('KeyE', 60); await g.pic('own_' + m); let row = null;
      for (let k = 0; k < 4 && !row; k++) { if (k) { await g.until((q) => !q.phase, 600); await g.step(70); } await g.tap('KeyF', 6); await g.tap('KeyF', 6);
        for (let j = 0; j < 260; j++) { s = await g.snap(); if (!s.phase || s.phase === 'bite') break; await g.page.keyboard.press('KeyW'); await g.step(44); } // הג'יג: W מקפיץ אותו בקצב
        s = await g.fight(s.cfg.rod === 'SR-DEEP', 'own_' + m); if (s.phase === 'land') { await g.step(20); if (!k) await g.pic(`own_${m}_land`); s = await g.until((q) => q.phase === 'show' || q.phase === 'lost', 200, 10); if (s.phase === 'show') { await g.step(50); await g.pic(`own_${m}_show`); row = s.fish; } } }
      ok(`${m}: תפס דג לבד`, !!row, J(row));
      await g.until((q) => !q.phase, 900, 20); await g.step(70); await g.tap('KeyE', 20); s = await g.snap();
      const a = await g.ev(() => { const P = window.__TC3D.api('player'); return { m: P.mode(), c: P.crewed(), p: P.puppetOn(), v: P.vehicle() }; }); await g.hold('KeyW', 240); const v = await g.ev((id) => window.__TC3D.api('vehicles').get(id), r.vid);
      ok(`${m}: E — חזרה להגה, והסירה נוסעת`, !s.at && a.m === 'drive' && !a.c && !a.p && a.v === r.vid && v.speed > 3, v.speed.toFixed(1) + ' מ"ש');
    }
    await g.done();
  },
  async rocks() {
    const g = await boot(1140); await g.board(1); let s = await g.snap(); const k = s.asking.findIndex((t) => /שובר הגלים/.test(t)); ok('שובר הגלים ברשימת היעדים', k >= 0, J(s.asking)); await g.tap('Digit' + (k + 1), 10);
    s = await g.until((q) => q.at === 'land', 3600, 20); const b = s.boats[0]; ok('נקשרים לשובר הגלים', s.at === 'land' && Math.hypot(b.x - 806, b.z - 1113) < 1.2, `${b.x},${b.z}`); await g.step(60); await g.pic('rocks_moored');
    const where = () => g.ev(() => { const P = window.__TC3D.api('player'); return { ...P.position(), m: P.mode(), c: P.crewed(), pup: P.puppetOn(), ctl: P.controlEnabled(), busy: window.__TC3D.api('fishing').busy() }; });
    s = await g.ashore('land'); let p = await where(); ok('יוסף ירד אל האבנים', !s.at && p.m === 'foot' && !p.c && !p.pup && p.ctl && !p.busy && p.x < 804 && Math.abs(p.y - 1.3) < 0.2, J(p)); await g.pic('rocks_ashore');
    // הולכים אל העמדה (5 מ' מערבה, 7 דרומה) ודגים כמו בכל מזח
    await g.walk(799.6, 1120); await g.ev(() => window.__TC3D.api('fishing').load().then(() => 1)); await g.step(20); await g.tap('KeyF', 60); let f = await g.ev(() => window.__TC3D.api('fishing').state()); ok('F בעמדה: דגים משובר הגלים', f.phase === 'aim' && f.spot === 'breakwater', J(f));
    let got = null; for (let i = 0; i < 5 && !got; i++) { await g.step(50); await g.page.keyboard.down('KeyF'); await g.step(50); await g.page.keyboard.up('KeyF'); const ph = async (L, max) => { for (let t = 0; t < max; t += 6) { f = await g.ev(() => window.__TC3D.api('fishing').state()); if (L.includes(f.phase)) return f.phase; await g.step(6); } return f.phase; };
      if (await ph(['bite'], 1800) !== 'bite') continue; if (!i) await g.pic('rocks_bite'); await g.tap('KeyF', 4); let h = false; for (let t = 0; t < 500; t++) { f = await g.ev(() => window.__TC3D.api('fishing').state()); if (f.phase !== 'fight') break; const w = f.fight.T < 0.7; if (w !== h) { h = w; await g.page.keyboard[w ? 'down' : 'up']('KeyF'); } await g.step(5); } if (h) await g.page.keyboard.up('KeyF'); if (await ph(['show', 'aim'], 200) === 'show') { got = f; await g.step(90); await g.pic('rocks_fish'); await g.tap('KeyF', 90); } }
    ok('דג משובר הגלים', !!got && (await g.ev(() => window.__TC3D.api('fishing').log())).water.shore >= 1); await g.tap('KeyE', 40);
    await g.ev(() => { window.__TC3D.save('sea2'); window.__TC3D.load('sea2'); }); await g.step(200); s = await g.snap(); p = await where(); ok('שמירה וטעינה: יוסף על האבנים והסירה מחכה', s.rental && Math.hypot(s.boats[0].x - 806, s.boats[0].z - 1113) < 1.5 && p.m === 'foot' && Math.hypot(p.x - 799.6, p.z - 1120) < 6, J([s.boats[0], p.x, p.z]));
    await g.walk(801.5, 1113); await g.walk(806, 1113, 200); s = await g.until((q) => q.at === 'land', 200, 10); ok('חזר לסירה בהליכה', s.at === 'land'); await g.step(80);
    await g.tap('KeyF', 10); const a = (await g.snap()).asking || []; await g.tap('Digit' + a.length, 20); s = await g.until((q) => q.at === 'done', 9000, 40); ok('חזרו ונקשרו במעגן', s.at === 'done' && Math.hypot(s.boats[0].x - 838.5, s.boats[0].z - 1140) < 1.8 && !s.rental, `${s.boats[0].x},${s.boats[0].z}`); s = await g.ashore(); ok('ירד למזח', !s.at);
    // קפיצה במפה משם: הסירה חוזרת לבד וההשכרה נסגרת
    await g.step(60); await g.ev(() => window.__TC3D.api('player').teleport(846, 1140, -Math.PI / 2)); await g.step(80); await g.board(1); await g.tap('Digit' + (k + 1), 10); const trace = []; for (let i = 0; i < 60; i++) { s = await g.snap(); if (s.at === 'land') break; trace.push(`${s.boats[0].x},${s.boats[0].z}`); await g.step(60); } ok('שוב נקשרים שם', s.at === 'land' && Math.abs(s.boats[0].x - 806) < 1.5, trace.join(' ')); await g.step(60); s = await g.ashore('land'); ok('ושוב יורדים', !s.at, s.at); await g.ev(() => window.__TC3D.api('player').teleport(960, 1140, 0)); await g.step(200);
    s = await g.snap(); p = await where(); ok('עזב בלי הסירה: ההשכרה נסגרה ויוסף חופשי', !s.rental && !s.at && p.ctl, J(s.rental)); for (let i = 0; i < 60 && (await g.snap()).boats[0].mode !== 'moored'; i++) await g.step(60); ok('והסירה חזרה למעגן לבד', (await g.snap()).boats[0].mode === 'moored', J((await g.snap()).boats[0])); await g.done();
  },
  async trip() {
    const g = await boot(1140), m0 = await g.money(); const { a, r } = await g.board(1);
    ok('F ליד "שחף" מציע השכרה', a && a.length === 4 && /₪140/.test(a[0]), J(a)); ok('שכר לשעתיים, 140', r && r.boat === 'shahaf' && m0 - (await g.money()) === 140);
    let s = await g.snap(); ok('עלה לסירה בהליכה ונשאל לאן', s.at === 'berth' && s.asking.length === 8, s.at); await g.pic('trip_board');
    ok('הסקיפר על הסירה', await g.ev(() => { const q = window.__TC3D.api('npc').get('sea_skipper_shahaf'), p = window.__TC3D.api('player').position(); return !!q && Math.hypot(q.x - p.x, q.z - p.z) < 4; }));
    s = await g.sail(0); const b = s.boats[0]; ok('הגיע לשונית ועגן', s.at === 'spot' && s.spot === 'SEA-1' && Math.hypot(b.x - spotAt(0).x, b.z - spotAt(0).z) < 26, `${b.x},${b.z}`); await g.pic('trip_spot');
    await g.tap('KeyF', 6); s = await g.snap(); ok('F פותח את תפריט הציוד', s.tackle && s.cfg.rod === 'SR-JIG', J(s.cfg)); await g.pic('trip_tackle'); await g.tap('KeyF', 6); s = await g.snap(); ok('הפיתיון יורד', s.phase === 'drop');
    // הדג יכול לברוח — כמו במשחק; עד שלוש הטלות
    let row = null; for (let i = 0; i < 3 && !row; i++) { if (i) { await g.until((q) => !q.phase, 600); await g.step(70); await g.tap('KeyF', 6); await g.tap('KeyF', 6); } s = await g.fight(false, 'trip'); if (s.phase === 'land') { s = await g.until((q) => q.phase === 'show' || q.phase === 'lost', 200, 10); if (s.phase === 'show') { await g.step(50); await g.pic('trip_show'); row = s.fish; } } }
    ok('תפס דג במקשים', !!row, J(row)); const log = await g.ev(() => window.__TC3D.api('fishing').log()); ok('הדג נרשם ביומן (ים)', log.water.sea === 1);
    s = await g.home(); ok('חזר ונקשר במעגן', s.at === 'done' && s.boats[0].mode === 'moored' && Math.hypot(s.boats[0].x - 838.5, s.boats[0].z - 1140) < 1.8 && !s.rental, `${s.boats[0].x},${s.boats[0].z}`); await g.pic('trip_dock');
    s = await g.ashore(); const p = await g.ev(() => { const P = window.__TC3D.api('player'); return { ...P.position(), m: P.mode(), c: P.crewed(), pup: P.puppetOn(), ctl: P.controlEnabled() }; }); ok('ירד בהליכה אל המזח', !s.at && p.m === 'foot' && !p.c && !p.pup && p.ctl && p.x > 840 && Math.abs(p.y - 1.7) < 0.2, `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`);
    const x0 = p.x; await g.hold('KeyW', 60); ok('הולך כרגיל על המזח', (await g.ev(() => window.__TC3D.api('player').position().x)) > x0 + 1); await g.done();
  },
  async helm() {
    const g = await boot(1140); await g.board(1); await g.tap('Digit7', 10); let s = await g.until((q) => q.at === 'helm', 900, 20); ok('"אני אוהג" — יוסף בהגה', s.at === 'helm');
    await g.page.keyboard.down('KeyW'); await g.step(420); const v = await g.ev(() => { const T = window.__TC3D; return T.api('vehicles').get(T.api('player').vehicle()); }); ok('במרינה הסירה לא עוברת 5 קשר גם בגז מלא', v.speed > 1.8 && v.speed < 3.2, (v.speed / 0.5144).toFixed(1) + ' קשר'); await g.page.keyboard.up('KeyW');
    // בלב ים: F עוצר, מטיל עוגן ופותח את התפריט
    await g.ev(() => { const T = window.__TC3D, id = T.api('player').vehicle(); T.api('vehicles').teleport(id, { x: 764, z: 1470, heading: Math.PI }); }); await g.hold('KeyW', 240); s = await g.snap(); const sp = await g.ev(() => { const T = window.__TC3D; return T.api('vehicles').get(T.api('player').vehicle()).speed; }); ok('בים הפתוח מהר', sp > 6, sp.toFixed(1) + ' מ"ש'); await g.pic('helm');
    await g.hold('KeyS', 150); await g.tap('KeyF', 20); s = await g.until((q) => q.tackle, 300, 20); ok('עצר לדוג איפה שרצה', s.at === 'spot' && s.tackle); await g.tap('KeyE', 10);
    s = await g.home(); ok('הסקיפר החזיר למעגן', s.at === 'done' && Math.hypot(s.boats[0].x - 838.5, s.boats[0].z - 1140) < 1.8); await g.done();
  },
  async deep() {
    const g = await boot(1095, { hour: 21.5 }); await g.board(3); let s = await g.sail(3); ok('"אלבטרוס" במים הכחולים', s.spot === 'SEA-4'); await g.pic('deep_spot'); await g.tap('KeyF', 6); s = await g.snap(); ok('מומלצת חכת העומק ומשקולת 600', s.cfg.rod === 'SR-DEEP' && s.cfg.weight === 'w600', J(s.cfg)); await g.tap('KeyF', 6);
    s = await g.fight(true, 'deep'); let show = s; for (let i = 0; i < 2 && show.phase !== 'show'; i++) { show = await g.until((q) => q.phase === 'show' || !q.phase, 700, 10); if (!show.phase) { await g.step(70); await g.tap('KeyF', 6); await g.tap('KeyF', 6); await g.fight(true, 'deep2'); } }
    ok('הסליל החשמלי העלה דג מהעומק', show.phase === 'show', J(show.fish)); await g.step(50); await g.pic('deep_show'); await g.done();
  },
  async storm() {
    const g = await boot(1140); await g.board(1); await g.sail(0); await g.tap('KeyF', 6); await g.tap('KeyF', 6); await g.until((q) => q.phase === 'wait', 1500); await g.ev(() => window.__TC3D.api('render').setWeather('storm', 0)); await g.step(190);
    let s = await g.snap(); ok('הסערה קרעה את החוט', s.phase === 'lost', s.phase); s = await g.until((q) => q.at === 'home', 700, 20); ok('מרימים עוגן וחוזרים', s.at === 'home'); await g.step(240); await g.pic('storm');
    s = await g.until((q) => q.at === 'done', 14000, 100); ok('הגיע למעגן בסערה', s.at === 'done' && Math.hypot(s.boats[0].x - 838.5, s.boats[0].z - 1140) < 2.2, `${s.boats[0].x},${s.boats[0].z}`); await g.ashore();
    await g.step(120); await g.tap('KeyF', 10); ok('בסערה לא משכירים', !(await g.snap()).asking); await g.done();
  },
  async exam() {
    const g = await boot(1185, { lic: false }), m0 = await g.money(); const { a } = await g.board(1); ok('המבחן מוצע ליד סירת המבחן', a && /120/.test(a[0]), J(a)); let s = await g.snap(); ok('בהגה, והמבחן רץ', s.at === 'helm' && s.exam && m0 - (await g.money()) === 120);
    const X = D.exam.gates, pts = [[828, 1205, 4], [824, 1228, 4], [803, 1243, 7], ...X.flatMap((q) => [[q.x - Math.sin(q.h) * 16, q.z + Math.cos(q.h) * 16, 7], [q.x + Math.sin(q.h) * 5, q.z - Math.cos(q.h) * 5, 7]]), [742, 1046, 5], [772, 1100, 7], [774, 1190, 7], [788, 1244, 6], [812, 1240, 4], [826, 1222, 3], [829, 1203, 2.4]];
    // נהג: אירועי מקלדת לפי המיקום — W/S/A/D כמו שחקן
    const r = await g.ev((pts) => { const T = window.__TC3D, L = T.engine.loop, V = T.api('vehicles'), P = T.api('player'), F = T.api('fishing'), held = {}, set = (k, v) => { if (!!held[k] !== v) { held[k] = v; window.dispatchEvent(new KeyboardEvent(v ? 'keydown' : 'keyup', { code: k, bubbles: true })); } }; let i = 0, n = 0;
      for (; n < 2600 && i < pts.length; n++) { const v = V.get(P.vehicle()); if (!v || F.sea().S.at !== 'helm') break; const [x, z, sp] = pts[i], d = Math.hypot(x - v.x, z - v.z); if (d < 7) { i++; continue; } const h = Math.atan2(x - v.x, -(z - v.z)), dh = Math.atan2(Math.sin(h - v.heading), Math.cos(h - v.heading)), lim = Math.abs(dh) > 0.6 ? Math.min(sp, 3) : sp; set('KeyW', v.speed < lim); set('KeyS', v.speed > lim + 1.5); set('KeyD', dh > 0.06); set('KeyA', dh < -0.06); L.step(6, false); }
      for (const k of Object.keys(held)) set(k, false); return { i, of: pts.length }; }, pts);
    s = await g.snap(); ok('ארבעה שערים', s.exam && s.exam.next === 4, J(r) + ' ' + J(s.exam && { t: Math.round(s.exam.t), why: s.exam.why })); await g.pic('exam'); await g.step(60); await g.tap('KeyE', 10); s = await g.until((q) => q.at === 'done', 5000, 60);
    ok('רישיון סירה', (await g.ev(() => window.__TC3D.api('fishing').licence('BOAT-B'))) === 'owned'); s = await g.ashore(); ok('ירד מסירת המבחן', !s.at); await g.done();
  },
  async save() {
    const g = await boot(1140); await g.board(2); let s = await g.sail(0); const a = s.boats[0]; await g.ev(() => { window.__TC3D.save('sea1'); window.__TC3D.load('sea1'); }); s = await g.until((q) => q.at === 'spot', 600, 20);
    ok('שמירה בלב ים: אותה סירה, אותו מקום, וההשכרה', s.at === 'spot' && s.rental && s.rental.boat === 'shahaf' && Math.hypot(s.boats[0].x - a.x, s.boats[0].z - a.z) < 8, `${s.boats[0].x},${s.boats[0].z}`); ok('סירה אחת בלבד', (await g.ev(() => window.__TC3D.api('vehicles').list().filter((v) => v.type === 'seagull').length)) === 1); await g.pic('save');
    await g.tap('KeyF', 6); await g.tap('KeyF', 6); ok('ממשיכים לדוג אחרי הטעינה', (await g.snap()).phase === 'drop'); await g.tap('KeyF', 40); s = await g.home(); ok('וחוזרים למעגן', s.at === 'done'); await g.ashore();
    // קפיצה במפה / משימה באמצע: הסירה חוזרת לבד ויוסף חופשי
    await g.step(60); await g.ev(() => window.__TC3D.api('player').teleport(846, 1140, -Math.PI / 2)); await g.step(80); await g.board(1); await g.sail(0); await g.ev(() => { const P = window.__TC3D.api('player'); P.setCrewed(false); window.__TC3D.api('vehicles').teleport(P.vehicle(), { x: 870, z: 1193, heading: 0 }); P.exit(); }); await g.step(90);
    const q = await g.ev(() => { const P = window.__TC3D.api('player'); return { m: P.mode(), pup: P.puppetOn(), ctl: P.controlEnabled(), cut: !!P.cutNow(), at: window.__TC3D.api('fishing').sea().snapshot().at, busy: window.__TC3D.api('fishing').busy() }; }); ok('ירד באמצע: יוסף חופשי, הדיג משוחרר', q.m === 'foot' && !q.pup && q.ctl && !q.cut && !q.at && !q.busy, J(q)); await g.done();
  },
};
for (const k of run) { const t = Date.now(); console.log(`\n── ${k}`); try { await T[k](); } catch (e) { ok(k + ' נפל', false, (e && (e.stack || e.message) || '').slice(0, 600)); } console.log(`   ${((Date.now() - t) / 1000).toFixed(0)} שנ'`); }
console.log(bad ? `\n${bad} מתוך ${n} נכשלו` : `\nהכול עבר (${n})`); process.exit(bad ? 1 : 0);

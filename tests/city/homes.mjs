#!/usr/bin/env node
// הבתים שקונים כדי לגור בהם (r9-homes): קנייה בלוח, שלט ואורות, שינה (גם מול שבת), הבית הראשי וטעינה, חנייה, מזח, מכירה, ושמירה ישנה.
// TC3D_DIST=<בנייה> node tests/city/homes.mjs [--only core,cars,dock,deck,rooms]   — כל חלק בדפדפן משלו, ואפשר להריץ במקביל
import path from 'node:path'; import { chromium } from 'playwright'; import { fileURLToPath } from 'node:url'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), i = process.argv.indexOf('--only'), only = i < 0 ? null : process.argv[i + 1].split(',');
const sv = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0), b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0, n = 0; const ok = (name, c, info) => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + name + (info === undefined || (c && typeof info !== 'string') ? '' : ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)))); };
const page = await b.newPage({ viewport: { width: 480, height: 270 } }); page.setDefaultTimeout(240000); const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (/בתים|חדרים|מרפסת/.test(m.text()) && m.type() !== 'log') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.message));
await page.goto(sv.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=11'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const T = window.__TC3D, X = (window.X = {});
  X.T = T; X.H = () => T.api('city').homes(); X.E = () => T.api('economy'); X.R = () => T.api('city').rooms(); X.P = () => T.api('player'); X.V = () => T.api('vehicles'); X.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  X.go = async (id, out = 4) => { const d = X.R().door(id); if (X.P().mode() === 'drive') X.P().exit(true); X.P().teleport(d.x + d.nx * out, d.z + d.nz * out, d.heading); T.stepOnly(130); await X.wait(50); T.stepOnly(130); };
  X.until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { T.stepOnly(4); if (f()) return true; await X.wait(20); } return false; };
  X.pick = async (re) => { const m = X.R().menu(); T.stepOnly(2); const r = X.R().choose(re); T.stepOnly(6); return { m, r }; };
  X.story = () => { T.emit('story:chapter', { chapter: 6 }); T.stepOnly(2); };
  X.toW = (id, x, z) => { const d = X.R().door(id); return [d.wx + d.nz * x + d.nx * z, d.wz - d.nx * x + d.nz * z]; };
});
const part = async (name, f) => { if (only && !only.includes(name)) return; try { if (name !== 'core') await ev(() => X.story()); await f(); } catch (e) { ok(name + ' — קרס', false, String(e.message).slice(0, 300)); } };
const HOMES = await ev(() => X.H().list().map((h) => h.id));

await part('core', async () => {
  const id = HOMES[0];
  ok('לפני הקנייה: אף בית לא שלך, וספירת הנכסים לא השתנתה', await ev(() => X.H().list().every((h) => !h.owned) && X.E().businesses().every((q) => q.group !== 'home') && X.E().standing().owned === 0), await ev(() => X.E().businesses().length));
  ok('אי אפשר לקנות לפני פרק 2', await ev((id) => !X.H().buy(id).ok, id), await ev((id) => X.E().homes().why(id), id));
  await ev(() => { X.E().add(100000, 'test'); X.story(); });
  const m0 = await ev(() => X.E().money());
  const r = await ev(async (id) => { await X.go(id); const a = await X.R().enter(id, { force: true }); X.T.stepOnly(60); const acts = X.R().actions().map((q) => q.id || q); X.R().run('deal'); const m = X.R().menu(); return { a, acts, m }; }, id);
  ok('בית פתוח: נכנסים, ויש לוח קנייה בלי שינה', r.a && JSON.stringify(r.acts).includes('deal') && !JSON.stringify(r.acts).includes('"sleep"'), r);
  const buy = await ev(async (id) => { const c = X.R().choose(/לקנות ב/); X.T.stepOnly(4); const own = X.H().own(id); await X.until(() => X.R().state() === 'out', 9000); await X.until(() => X.R().inside(), 15000); X.T.stepOnly(20); return { ok: own, c, again: X.R().actions().map((q) => q.id).join(' ') }; }, id); ok('אחרי הקנייה הבית נבנה מחדש, עם שינה ולוח בית', /panel/.test(buy.again) && /sleep/.test(buy.again), buy);
  ok('הקנייה עוברת', buy.ok, buy); ok('שולם המחיר המדויק', m0 - (await ev(() => X.E().money())) === 2400, m0);
  ok('ספירת הנכסים והאבנים לא זזה', await ev(() => X.E().standing().owned === 0 && X.E().businesses().filter((q) => q.owned).length === 0 && X.E().businesses('home').filter((q) => q.owned).length === 1));
  await ev(async () => { X.R().exit('main'); X.T.stepOnly(200); }); ok('השלט התחלף והפנסים דולקים', await ev((id) => /1/.test(X.H().debug().sig) && X.H().own(id), id), await ev(() => X.H().debug()));
  const s = await ev(async (id) => { const T = X.T; T.setTime(22); const a = await X.R().enter(id, { force: true }); T.stepOnly(30); X.R().run('sleep'); T.stepOnly(2); const m = X.R().menu(), c = X.R().choose(/בוקר/); for (let k = 0; k < 160; k++) T.stepOnly(1); const t = T.api('core').time(); return { a, m, c, tod: t.tod, day: t.day }; }, id);
  ok('ישנים וקמים ב-07:00', Math.abs(s.tod - 7) < 0.2, s);
  const sh = await ev(async () => { const T = X.T; T.api('core').setTime(16, 6); X.R().run('sleep'); T.stepOnly(2); X.R().choose(/8/); for (let k = 0; k < 160; k++) T.stepOnly(1); const t = T.api('core').time(); return { tod: t.tod, day: t.day }; });
  ok('שינה מערב שבת לא נכנסת לשבת', sh.day === 7 ? sh.tod >= 18 : !(sh.day === 6 && sh.tod >= 18), sh);
  const w = await ev(async (id) => { X.H().setMain(id); X.R().exit('main'); X.T.stepOnly(30); await X.wait(80); X.P().teleport(1945, 1690, 0); X.T.stepOnly(20); X.T.save('t1'); X.H().setMain(null); X.E().homes().sell(id); X.T.load('t1'); const r = await X.until(() => X.R().inside()); return { r, b: X.R().building(), room: X.R().room(), main: X.H().main(), own: X.H().own(id) }; }, id);
  ok('בית ראשי: אחרי טעינה קמים בו, והבעלות נשמרה', w.r && w.b === id && w.main === id && w.own, w);
  const old = await ev(async (id) => { X.R().exit('main'); X.T.stepOnly(20); const js = JSON.stringify; let cut = 0; JSON.stringify = (o, ...a) => { if (o && o.systems && o.systems.economy) { o = JSON.parse(js(o)); cut += 'casa' in o.systems.economy && 'homes' in o.systems.city ? 1 : 0; delete o.systems.economy.casa; delete o.systems.city.homes; } return js(o, ...a); }; X.T.save('t2'); JSON.stringify = js; const r = X.T.load('t2'); await X.wait(300); X.T.stepOnly(120); return { r, own: X.H().list().filter((h) => h.owned).length, main: X.H().main(), inside: X.R().inside(), cut }; }, id);
  ok('שמירה ישנה בלי בתים נטענת, ואף בית לא שלך', old.cut > 0 && old.own === 0 && old.main === null && !old.inside, old);
  const sell = await ev((id) => { X.E().homes().buy(id, true); const a = X.E().money(), n = X.H().sell(id); return { n, d: X.E().money() - a, own: X.H().own(id) }; }, id); ok('מכירה חזרה ב-75%', sell.n === 1800 && sell.d === 1800 && !sell.own, sell);
});
await part('cars', async () => {
  const r = await ev(async () => { const id = X.H().list()[0].id; X.E().add(9000, 't'); X.E().homes().buy(id, true); await X.go(id, 6); const at = X.H().stall(id, 0), vid = X.V().spawn('hatch', { x: at.x, z: at.z, heading: at.heading }, { driver: 'none', color: '#2f8f5a' }); X.P().enter(vid, true); X.T.stepOnly(20); X.P().exit(true); X.P().teleport(...X.toW(id, 1, 6), 0); X.T.stepOnly(150); const p = X.H().parked(id), v = X.V().get(vid); X.T.save('c1'); X.P().teleport(1945, 1690, 0); X.V().despawn(vid); X.T.stepOnly(60); X.T.load('c1'); X.T.stepOnly(120); await X.wait(200); X.T.stepOnly(200); const q = X.V().get(X.V().nearest(at.x, at.z, 3, () => true)); const one = X.V().list().filter((o) => Math.hypot(o.x - at.x, o.z - at.z) < 8 && o.type === 'hatch').length; return { p, v: v && [v.x, v.z], at, q: q && { t: q.type, c: q.color }, one }; });
  ok('רכב בחנייה נרשם', r.p.length === 1 && r.p[0].type === 'hatch', r); ok('אחרי טעינה הוא שם, פעם אחת', !!r.q && r.q.t === 'hatch' && r.one === 1, r);
  const far = await ev(async () => { const id = X.H().list()[0].id, at = X.H().stall(id, 0); X.P().teleport(2700, 900, 0); X.T.stepOnly(200); const v = X.V().nearest(at.x, at.z, 3, () => true); if (v) X.V().despawn(v); X.T.stepOnly(100); X.P().teleport(...X.toW(id, 1, 7), 0); X.T.stepOnly(260); const q = X.V().get(X.V().nearest(at.x, at.z, 3, () => true)); return { had: !!v, q: q && q.type }; }); ok('רכב שפונה מרחוק חוזר לחנייה כשמגיעים', far.q === 'hatch', far);
});
await part('dock', async () => {
  const r = await ev(async () => { const id = 'casa_water'; X.E().add(99000, 't'); X.E().homes().buy(id, true); await X.go(id, 3); await X.until(() => false, 1500); X.H().debug(); const M = X.T.api('city').island ? 1 : 0; void M; await X.until(() => X.T.api('city').island && X.T.api('city').island().ready(), 12000); const [bx, bz] = X.toW(id, -0.9, -27); X.P().teleport(bx, bz, 0); X.T.stepOnly(60); const vid = X.V().spawn('boat_m650', { x: bx, z: bz - 3, heading: 0 }, { driver: 'none', color: '#d8302a' }); X.P().enter(vid, true); X.T.stepOnly(20); X.P().exit(true); X.T.stepOnly(60); const b0 = X.H().boat(id), v = X.V().get(vid), md = X.V().moored(vid); X.T.save('d1'); X.V().despawn(vid); X.T.load('d1'); X.T.stepOnly(60); await X.go(id, 3); await X.until(() => X.H().debug().live.some(([k]) => /dock/.test(k)), 9000); const l = X.H().debug().live.find(([k]) => /dock/.test(k)); const w = l && X.V().get(l[1]); return { b0, md, w: w && w.type, moor: l && X.V().moored(l[1]) }; });
  ok('יורדים מסירה ליד המזח — היא נקשרת ונרשמת', !!r.b0 && r.b0.type === 'boat_m650' && !!r.md, r); ok('אחרי טעינה הסירה קשורה במזח', r.w === 'boat_m650' && !!r.moor, r);
});
await part('deck', async () => {
  for (const id of HOMES) { const r = await ev(async (id) => { const D = X.T.api('city').decks(); if (!D.list().includes(id + '_deck')) return null; await X.go(id); const a = await X.R().enter(id, { force: true }); X.T.stepOnly(20); X.R().run('deck'); const o = await X.until(() => D.active() === id + '_deck'), y0 = X.P().position().y; for (let h = 0; h < 8; h++) { X.P().teleport(X.P().position().x, X.P().position().z, (h * Math.PI) / 4); X.T.input.hold('up'); X.T.stepOnly(110); X.T.input.clear(); } const y1 = X.P().position().y; D.run('in'); const back = await X.until(() => X.R().inside()); return { a, o, y0, y1, back, room: X.R().room() }; }, id); if (r) { ok(id + ': יוצאים למרפסת, לא נופלים, וחוזרים פנימה', r.o && Math.abs(r.y0 - r.y1) < 0.3 && r.back, r); await ev(() => { X.R().exit('main'); X.T.stepOnly(30); }); } }
});
await part('rooms', async () => { // כל פעולה בכל בית: אפשר להגיע אליה בהליכה מהכניסה, והיא רצה בלי שגיאה
  await ev(() => { X.E().add(900000, 't'); });
  for (const own of [false, true]) for (const id of HOMES) { if (own) await ev((id) => X.E().homes().buy(id, true), id);
    const r = await ev(async (id) => { await X.go(id); const a = await X.R().enter(id, { force: true }); X.T.stepOnly(20); if (!a) return { a, err: X.R().err() }; const L = X.R().actions(), R = X.R().R(), P = X.R().plan(), miss = [], st = P.length > 1, p0 = X.R().pos(); for (const q of L) { const s = q.si ?? q.storey ?? 0; let from = p0; if (s !== p0.storey) { const up = L.find((x) => (x.si ?? 0) === s && x !== q); if (!up) continue; X.R().walkTo(up.x, up.z, 0, s); X.T.stepOnly(3); from = X.R().pos(); } else X.R().walkTo(p0.x, p0.z, 0, 0); X.T.stepOnly(2); const path = X.R().path(q.x, q.z), e = path && path[path.length - 1], ex = e && (e.x ?? e[0]), ez = e && (e.z ?? e[1]); if (!path || !path.length || Math.hypot(ex - q.x, ez - q.z) > (q.r || 1.2) * 0.9) miss.push([q.id, q.x, q.z, e, P[s].rooms.map((r) => { const u = X.R().path((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); return r.id + ':' + (u ? 1 : 0); }).join(' ')]); void from; } void R; return { a, n: L.length, miss, ids: L.map((q) => q.id).join(' '), ms: X.R().stats().enterMs, calls: X.R().stats().calls }; }, id);
    ok(`${id}${own ? ' (שלך)' : ''}: ${r.n} פעולות, כולן בהישג הליכה`, r.a && !r.miss.length, r.miss && r.miss.length ? r : r.a ? r.ids : r); await ev(() => { X.R().exit('main'); X.T.stepOnly(30); }); }
});
await part('yard', async () => { // הפעולות שבחצר: מתקרבים ברגל, F, ורואים משהו זז
  for (const [id, k] of [['casa_hills', 'grill'], ['casa_farm', 'grill'], ['casa_family', 'grill'], ['casa_north', 'chop'], ['casa_water', 'tub']]) {
    const r = await ev(async ({ id }) => { X.E().add(100000, 't'); X.E().homes().buy(id, true); await X.go(id); const o = X.H().outside(id)[0]; let got = null; const off = X.T.on('homes:yard', (e) => { got = e.act; }); void off; for (const [dx, dz] of [[0, 1.3], [1.5, 0], [-1.5, 0], [0, -1.5]]) { const [x, z] = X.toW(id, o.x + dx, o.z + dz); X.P().teleport(x, z, 0); X.T.stepOnly(8); const p = X.P().position(); if (Math.hypot(p.x - x, p.z - z) > 0.6) continue; X.T.input.tap('action'); X.T.stepOnly(4); if (got) break; } return { got }; }, { id });
    ok(`${id}: בחצר — ${k}`, r.got === k, r); }
});
await part('stairs', async () => { // עולים ויורדים במדרגות במקש קדימה: [בית, תחתית, כיוון]
  for (const [id, x, z, yaw] of [['casa_hills', -1.45, -4.0, 0], ['casa_family', -0.75, -3.0, 0], ['casa_water', 3.3, -3.05, -Math.PI / 2], ['casa_palace', -2.05, -0.3, 0], ['casa_palace', 2.05, -0.3, 0]]) {
    const r = await ev(async ({ id, x, z, yaw }) => { await X.go(id); await X.R().enter(id, { force: true }); X.T.stepOnly(10); X.R().walkTo(x, z, yaw, 0); X.T.stepOnly(4); const walk = (y) => { for (let i = 0; i < 260; i++) { X.R().face(y); X.T.input.hold('up'); X.T.stepOnly(1); } X.T.input.clear(); X.T.stepOnly(10); return X.R().pos(); }; const a = walk(yaw), b = walk(yaw + Math.PI); X.R().exit('main'); X.T.stepOnly(30); return { a, b }; }, { id, x, z, yaw });
    ok(`${id}: עולים במדרגות ויורדים`, r.a.storey === 1 && r.b.storey === 0, r); }
});
ok('בלי שגיאות ואזהרות', !errs.length, errs.slice(0, 6)); console.log(`${n - bad}/${n}`); await b.close(); sv.close && sv.close(); process.exit(bad ? 1 : 0);

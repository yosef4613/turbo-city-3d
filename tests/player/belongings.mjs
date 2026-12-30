#!/usr/bin/env node
// מה שקונים נשאר ורואים אותו (shared/belongings.js · player/bag.js · home/house8/keep8.js): תיק ביד / נגרר / על הגב, תא המטען, F לוקח
// ומחזיר, משימה עם חפץ בידיים מסתירה, כלי הבית בבית, שמירה וטעינה (גם שמירה ישנה), בלי תוכניות שיידר חדשות ובלי שגיאות.
// שימוש: node tests/player/belongings.mjs [--no-build] [--shots <תיקייה>]   (‎TC3D_DIST — בנייה אחרת)
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
import { BAGS, HOME, createBelongings } from '../../src/shared/belongings.js';
import { bagGeometry } from '../../src/systems/player/bag_mesh.js';
import { computeLayout } from '../../src/systems/home/house8/layout.js';
import { buildInterior8 } from '../../src/systems/home/house8/interior8.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv;
if (!av.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
const SH = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null; if (SH) fs.mkdirSync(SH, { recursive: true });
let bad = 0, n = 0; const ok = (t, v, x = '') => { n++; if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t + (x !== '' ? ' — ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); };

// ---- בלי דפדפן: המלאי, הצורות, וכל רמות הבית ----
{
  const B = createBelongings(), seen = []; B.onChange((w) => seen.push(w));
  ok('הנתונים: 7 תיקים, 8 כלי בית, מחירים 45–420, מזהים ושמות יחידים', BAGS.length === 7 && HOME.length === 8 && [...BAGS, ...HOME].every((x) => x.price >= 45 && x.price <= 420) && new Set([...BAGS, ...HOME].flatMap((x) => [x.id, x.name])).size === 30);
  const r = [B.own('bag-pack'), B.held(), B.own('home-pots'), B.own('nope'), B.own('bag-brief'), B.held(), B.hold('bag-large'), B.hold('bag-pack'), B.stow(7), B.at(), B.has('home-pots'), B.list('bags').length, B.list('home').length];
  ok('own / has / list / held / hold / stow', JSON.stringify(r) === JSON.stringify([true, 'bag-pack', true, false, true, 'bag-brief', false, true, true, { at: 'trunk', vid: 7 }, true, 2, 1]) && seen.length > 4, r);
  { const Z = createBelongings(), g = () => (Z.parcel() ? 1 : 0), o = []; Z.own('home-pots'); o.push(g()); Z.own('home-pots'); o.push(g()); Z.dropParcel(); o.push(g()); Z.own('home-pots'); o.push(g()); Z.own('home-lamp'); o.push(g()); Z.own('bag-pack'); o.push(g()); Z.own('home-vase'); o.push(g()); Z.stow(3); Z.own('home-clock'); o.push(g()); Z.take(); o.push(g());
    ok('שקית של כלי בית: רק בקנייה חדשה וביד פנויה, ותיק ביד מחליף אותה', o.join('') === '110010010' && !('parcel' in Z.save(3)), o); }
  const C = createBelongings(); C.load(B.save(7), 12); const a = C.at(); C.load(B.save(3), 12); const b = C.at(); C.load(undefined); const c = [C.held(), C.list().length, C.at()]; C.load({ own: ['x', 'bag-pack', 5, 'bag-pack'], held: 'bag-large', at: 'trunk' }, 4);
  ok('שמירה וטעינה: תא המטען עובר לרכב שנטען, רכב אחר — ליד, שמירה ישנה — ריק, זבל לא מפיל', a.at === 'trunk' && a.vid === 12 && b.at === 'hand' && c[0] === null && c[1] === 0 && C.list().length === 1 && C.held() === null, { a, b, c });
  const T = BAGS.map((x) => [x.id, bagGeometry(x).triangles]); ok('כל תיק עד 900 משולשים', T.every((x) => x[1] <= 900), T);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/home/house8.json'))), own = HOME.map((x) => x.id), miss = []; let walk = 0, more = 0;
  for (let e = 1; e <= 8; e++) for (const t of [1, 2, 4, 6, 8]) { const s = computeLayout(cfg, e).main, p = buildInterior8(s, 0, t), q = buildInterior8(s, 0, t, own), w = (d) => JSON.stringify(d.floors.map((f) => [f.boxes, f.segs])); for (const h of HOME) if (q.keep.filter((k) => k.kind === h.kind).length !== 1) miss.push(`${e}/${t} ${h.kind}`); if (w(p) !== w(q)) walk++; more = Math.max(more, q.tris - p.tris); }
  ok('הבית: כל 8 הפריטים נמצאים בכל רמה, וההליכה לא השתנתה', !miss.length && !walk, miss.length ? miss : `עד ${more} משולשים`);
}

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(200000);
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/KHR_parallel/.test(m.text())) return; if (m.type() === 'error' || /בניית הפנים|THREE.*(shader|Program)/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), P = () => A('player');
    window.H = { T, A, P, B: () => P().belongings, bag: () => P().bag(), step: (k = 30) => { T.step(k); T.render && T.render(); }, prog: () => A('render').renderer().info.programs.length,
      mesh: () => { let m = null; A('render').scene().traverse((o) => { if (o.name === 'yosef-bag') m = o; }); return m; }, place: () => T.state().ui.place,
      // המצלמה סביב יוסף: a — זווית מהכיוון שלו (0 מלפנים), d מרחק, y גובה, ly — לאן מביטים
      cam(a, d, y, ly = 0.9, fov = 42) { const p = P().position(), h = p.heading + a, X = p.x + Math.sin(h) * d, Z = p.z - Math.cos(h) * d; A('render').setCameraOverride({ x: X, y: p.y + y, z: Z, lx: p.x, ly: p.y + ly, lz: p.z, fov }); } };
    try { A('traffic').setDensity(0); } catch { /* */ } A('police').setEnabled && A('police').setEnabled(false); T.step(5); if (P().mode() === 'drive') { P().exit(); T.step(90); }
    document.querySelectorAll('.tcui').forEach((e) => { e.style.opacity = 0; });
  });
  const shot = async (name) => { if (!SH) return; await page.evaluate(() => window.H.step(2)); await page.waitForTimeout(120); await page.evaluate(() => window.H.step(1)); fs.writeFileSync(path.join(SH, name + '.jpg'), await page.screenshot({ type: 'jpeg', quality: 86 })); };
  const p0 = await page.evaluate(() => { const H = window.H; H.step(10); return { prog: H.prog(), bag: H.bag(), mesh: !!H.mesh(), old: H.P().mode() }; });
  ok('משחק חדש: בלי תיק ובלי רשת', !p0.mesh && p0.bag.item === null, p0);

  // ---- כל תיק ביד / נגרר / על הגב ----
  for (const b of BAGS) {
    const r = await page.evaluate((id) => { const H = window.H; H.B().own(id); H.B().hold(id); H.step(50); const m = H.mesh(), g = H.bag(), y = H.A('render').scene().getObjectByName('yosef-root').position.y; let nm = 0; H.A('render').scene().traverse((o) => { if (o.name === 'yosef-bag') nm++; }); return { ...g, vis: !!m && m.visible, same: m && m.material === H.A('render').scene().getObjectByName('yosef').material, nm, gap: +(g.low - y).toFixed(3) }; }, b.id);
    ok(`${b.name}: נראה (${b.carry}), מעל הקרקע ובחומר של יוסף`, r.vis && r.same && r.nm === 1 && r.mode === b.carry && (b.carry === 'roll' ? Math.abs(r.gap) < 0.03 : r.gap > 0.12), { mode: r.mode, gap: r.gap, tris: r.triangles });
    if (SH) for (const [t, a, d] of [['f', 0.6, 3.1], ['b', 2.5, 3.1], ['s', -1.57, 3.0]]) { await page.evaluate(([a, d]) => window.H.cam(a, d, 1.35), [a, d]); await shot(`${b.id}_${t}`); }
    if (SH) { await page.evaluate(() => { const H = window.H; H.A('render').setCameraOverride(null); H.T.input.setVirtual ? H.T.input.setVirtual('up', true) : H.T.input.hold && H.T.input.hold('up'); H.T.step(50); H.cam(-1.2, 3.2, 1.3); }); await shot(`${b.id}_w`); await page.evaluate(() => { const H = window.H; H.T.input.setVirtual ? H.T.input.setVirtual('up', false) : H.T.input.release && H.T.input.release('up'); H.T.step(30); }); }
  }
  await page.evaluate(() => window.H.A('render').setCameraOverride(null));
  const p1 = await page.evaluate(() => window.H.prog()); ok('בלי תוכניות שיידר חדשות', p1 === p0.prog, `${p0.prog} → ${p1}`);

  // ---- חפץ של משימה בידיים ----
  const act = await page.evaluate(() => { const H = window.H, P = H.P(), Group = H.A('render').scene().getObjectByName('yosef-root').constructor; H.B().hold('bag-cabin'); H.step(30); const a = H.bag().visible, box = new Group(); P.setAction('carry', { prop: box }); H.step(40); const b = H.bag().visible, c = H.bag().offer; P.setAction(null); H.step(60); return { a, b, c, d: H.bag().visible }; });
  ok('חפץ של משימה בידיים — התיק מוסתר, ואחריו חוזר', act.a && !act.b && !act.c && act.d, act);

  // ---- הרכב ----
  const car = await page.evaluate(() => {
    const H = window.H, P = H.P(), V = H.A('vehicles'), id = P.lastVehicle(), v = V.get(id), L = V.spec(v.type).len; window.CAR = id;
    window.REAR = (k = 0.7) => { const q = V.get(id); return { x: q.x - Math.sin(q.heading) * (L / 2 + k), z: q.z + Math.cos(q.heading) * (L / 2 + k), h: q.heading }; };
    { const q = window.REAR(1.6); P.teleport(q.x, q.z, q.h); H.step(5); } P.enter(id); H.step(8); const boarding = H.bag().visible; H.T.step(400); H.step(2);
    const inCar = { mode: P.mode(), at: H.B().at(), m: H.bag().mode };
    P.exit(); H.T.step(120); H.step(2); const out = { mode: P.mode(), at: H.B().at(), vis: H.bag().visible, m: H.bag().mode };
    return { type: v.type, boarding, inCar, out, id };
  });
  ok('עולים לרכב — התיק עובר לתא המטען', car.boarding && car.inCar.mode === 'drive' && car.inCar.at.at === 'trunk' && car.inCar.at.vid === car.id, car);
  ok('יוצאים — הוא נשאר בתא המטען', car.out.mode === 'foot' && car.out.at.at === 'trunk' && car.out.m === 'car', car.out);
  const take = await page.evaluate(() => {
    const H = window.H, P = H.P(), side = H.place(); const r = window.REAR(0.7); P.teleport(r.x, r.z, r.h); H.step(30);
    const o1 = H.bag().offer, pl1 = H.place(); H.T.input.tap('phone'); H.step(20); const ph = { app: H.T.state().ui.phone, at: H.B().at().at }; H.T.input.tap('phone'); H.step(30);
    H.T.input.tap('action'); H.step(50); const a = H.B().at(), v = H.bag(); const o2 = v.offer, pl2 = H.place(); H.T.input.tap('action'); H.step(30); const b = H.B().at(); H.step(20); H.T.input.tap('action'); H.step(50); return { side, o1, pl1, ph, a, mode: v.mode, vis: v.visible, o2, pl2, b, c: H.B().at() };
  });
  ok('F ליד תא המטען: לוקח, מחזיר ולוקח שוב; P הוא תמיד הטלפון', take.o1 === 'take' && take.pl1 === 'my-bag' && take.ph.at === 'trunk' && take.a.at === 'hand' && take.vis && take.mode === 'hand' && take.o2 === 'stow' && take.b.at === 'trunk' && take.c.at === 'hand', take);
  const far = await page.evaluate(() => { const H = window.H, r = window.REAR(6); H.P().teleport(r.x, r.z, r.h); H.step(30); return { offer: H.bag().offer, place: H.place() }; });
  ok('רחוק מהרכב — אין הנחיה', !far.offer && far.place !== 'my-bag', far);
  if (SH) for (const id of ['bag-cabin', 'bag-large', 'bag-leather']) { await page.evaluate((id) => { const H = window.H, r = window.REAR(0.8); H.B().hold(id); H.P().teleport(r.x + Math.cos(r.h) * 0.5, r.z + Math.sin(r.h) * 0.5, r.h + 0.5); H.step(40); H.cam(-2.2, 4.4, 1.7, 0.8, 46); }, id); await shot('car_' + id); await page.evaluate(() => { const H = window.H; H.B().stow(window.CAR); H.step(10); const r = window.REAR(3.4); H.A('render').setCameraOverride({ x: r.x, y: H.P().position().y + 1.7, z: r.z, lx: window.REAR(-1).x, ly: H.P().position().y + 0.8, lz: window.REAR(-1).z, fov: 46 }); }); await shot('trunk_' + id); }
  await page.evaluate(() => window.H.A('render').setCameraOverride(null));

  const bed = await page.evaluate(() => { const H = window.H, V = H.A('vehicles'), p = H.P().position(), old = H.P().lastVehicle(); const id = V.spawn('pickup', { x: p.x + 9 * Math.sin(p.heading), z: p.z - 9 * Math.cos(p.heading), heading: p.heading }, { driver: 'none' }); H.B().hold('bag-cabin'); H.B().stow(id); H.step(120); const v = V.get(id), b = H.bag(), r = { mode: b.mode, vis: b.visible, up: +(b.low - v.y).toFixed(2) }; H.B().stow(old); H.step(4); r.closed = H.bag().visible; V.despawn(id); H.B().take(); H.step(4); return r; });
  ok('בטנדר רואים את התיק בארגז; ברכב סגור הוא לא מצויר', bed.mode === 'car' && bed.vis && bed.up > 1 && bed.up < 1.6 && !bed.closed, bed);

  // ---- שמירה וטעינה ----
  const sv = await page.evaluate(() => {
    const H = window.H, B = H.B(), r = window.REAR(0.7); H.P().teleport(r.x, r.z, r.h); for (const id of ['home-pots', 'home-vase']) B.own(id); B.hold('bag-duffel'); H.step(10); H.T.save('own'); B.hold('bag-pack'); B.stow(window.CAR); H.T.save('own2');
    const last = H.P().lastVehicle(); H.T.load('own'); H.step(20); const a = { held: B.held(), at: B.at(), home: B.list('home').map((x) => x.id), n: B.list('bags').length, vis: H.bag().visible };
    H.T.load('own2'); H.step(20); const b = { held: B.held(), at: B.at(), car: H.P().lastVehicle() }; window.CAR = b.car;
    return { a, b, last };
  });
  ok('שמירה וטעינה: התיק ביד, וכלי הבית', sv.a.held === 'bag-duffel' && sv.a.at.at === 'hand' && sv.a.home.join() === 'home-pots,home-vase' && sv.a.n === 7 && sv.a.vis, sv.a);
  ok('שמירה וטעינה: תיק בתא המטען — ברכב שנטען', sv.b.held === 'bag-pack' && sv.b.at.at === 'trunk' && sv.b.at.vid === sv.b.car, sv.b);
  const gone = await page.evaluate(() => { const H = window.H; const r = window.REAR ? H.P().position() : null; void r; H.A('vehicles').despawn(window.CAR); H.step(20); return { at: H.B().at(), m: H.bag().mode }; });
  ok('הרכב נעלם — התיק לא הולך לאיבוד', gone.at.at === 'hand' && gone.m === 'back', gone);
  const ev = await page.evaluate(() => { const H = window.H; H.B().load(null); H.step(4); const v0 = H.bag().visible; H.T.emit('inside:bought', { shop: 'bags', item: 'תיק מסמכים שחור', price: 290 }); H.T.emit('inside:bought', { shop: 'homeware', item: 'קומקום', price: 120 }); H.T.emit('inside:bought', { shop: 'cafe', item: 'אספרסו', price: 9 }); H.step(20); return { v0, held: H.B().held(), all: H.B().list().map((x) => x.id), vis: H.bag().visible }; });
  ok('קנייה בחנות (inside:bought) מכניסה לרשימה לפי השם', !ev.v0 && ev.held === 'bag-brief' && ev.all.join() === 'bag-brief,home-kettle' && ev.vis, ev);

  // ---- הבית ----
  const enter = async (lv) => page.evaluate(async (lv) => {
    const H = window.H, h = H.A('home'); h.setLevels(lv, lv); H.step(3); const i = h.info(); H.P().teleport(i.door.x, i.door.z + 0.5, 0); H.step(5); const r = await h.enter(); H.step(40); const q = h.interior();
    return { r, inside: h.info().inside, keep: q.keep, tris: q.tris, bag: H.bag(), yo: H.P().puppetPos() };
  }, lv);
  const h0 = await enter(1);
  ok('בבית: הקומקום על הכיריים, והתיק ביד גם בפנים', h0.inside && h0.keep.length === 1 && h0.keep[0].kind === 'kettle' && h0.bag.mode === 'hand' && h0.bag.visible && h0.bag.low > h0.yo.y + 0.12, { keep: h0.keep, bag: h0.bag, yo: h0.yo });
  const lay = await page.evaluate(() => { const H = window.H, m = H.mesh(), y = H.A('render').scene().getObjectByName('yosef'); return { a: m.layers.mask, b: y.layers.mask, mat: m.material === y.material }; });
  ok('בפנים: אותן שכבות ואותו חומר של יוסף', lay.a === lay.b && lay.mat, lay);
  const sit = await page.evaluate(() => { const H = window.H; H.A('home').goToAction('sit'); H.step(4); H.T.input.tap('action'); for (let i = 0; i < 70; i++) H.step(1); const b = H.bag(), y = H.P().puppetPos().y; H.T.input.tap('action'); H.step(20); return { mode: b.mode, gap: +(b.low - y).toFixed(3) }; });
  ok('יושבים — התיק עומד על הרצפה', sit.mode === 'floor' && Math.abs(sit.gap) < 0.03, sit);
  await page.evaluate(() => { const H = window.H; H.A('home').exit(); H.step(20); for (const id of ['home-pots', 'home-plates', 'home-lamp', 'home-clock', 'home-vase', 'home-glasses', 'home-bread']) H.B().own(id); });
  for (const lv of SH ? [1, 3, 5, 8] : [1, 5]) {
    const h = await enter(lv); ok(`הבית ברמה ${lv}: כל 8 הפריטים במקום`, h.inside && h.keep.length === 8, h.keep.map((k) => k.kind + '@' + k.k).join(' '));
    if (SH) for (const k of h.keep) { await page.evaluate((k) => { const H = window.H, F = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] }[k.face] || [0, 1], up = k.kind === 'clock'; H.A('home').walkTo(k.x + F[0] * 1.4, k.z + F[1] * 1.4, 0, k.f); H.step(6); H.P().cameraCut({ x: k.x + F[0] * 1.2 + 0.3, y: k.y + (up ? -0.05 : 0.7), z: k.z + F[1] * 1.2 + 0.2, lx: k.x, ly: k.y + (up ? 0 : 0.1), lz: k.z, fov: 50, then: 'hold', hard: true }); }, k); await shot(`home${lv}_${k.kind}`); }
    await page.evaluate(() => { const H = window.H; H.P().cameraCut(null, { jump: true }); H.A('home').exit(); H.step(10); });
  }
  const ward = await page.evaluate(() => { const H = window.H; H.P().openWardrobe(); H.step(3); const el = document.querySelector('.choice.on'); return el ? el.textContent : null; });
  ok('הארון: התיקים באותו לוח', !!ward && /תיקים/.test(ward) && /להשאיר את התיק בבית|לקחת איתי/.test(ward));
  ok('אין שגיאות', !errs.length, errs.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 400)); } finally { await browser.close(); await server.close(); }
console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);

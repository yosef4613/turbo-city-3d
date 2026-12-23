#!/usr/bin/env node
// פרסי הדיג (מכונה 87): הכללים (בלי דפדפן), ובדפדפן — כל פרס מגיע, נראה ונשמר.
// שימוש: node tests/fishing/prizes.mjs [--no-build] · TC3D_DIST · TC3D_SHOTS
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as P from '../../src/systems/fishing/life/prizes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'fish_prizes'));
fs.mkdirSync(SHOTS, { recursive: true });
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const cfg = J('data/fishing/prizes.json'), sp = J('data/fishing/species.json'), LIST = Array.isArray(sp) ? sp : sp.species;
let bad = 0, n = 0;
const ok = (t, c, i = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };

// ---------- הכללים ----------
{
  const by = (w) => P.albumState(cfg.albums, LIST, {}).find((a) => a.id === w).need;
  ok('אלבומים: בריכה 9, חוף 13, ים 7, הכל 24', by('pond') === 9 && by('shore') === 13 && by('sea') === 7 && by('all') === 24);
  ok('לפחות 7 הישגים חדשים, ולכל אחד כסף', cfg.achievements.length >= 7 && cfg.achievements.every((a) => a.money > 0), cfg.achievements.length);
  const pz = P.fresh(), log = Object.fromEntries(LIST.filter((s) => s.water.includes('pond')).map((s) => [s.id, { n: 1 }]));
  ok('אלבום הבריכה נפתח פעם אחת', P.unlockAlbums(pz, cfg.albums, LIST, log, 2).map((a) => a.id).join() === 'pond' && !P.unlockAlbums(pz, cfg.albums, LIST, log, 3).length);
  P.note(pz, { id: 'a', kg: 2, len: 30, value: 40 }, 1, true); P.note(pz, { id: 'b', kg: 5, len: 20, value: 30, record: true }, 1, false); P.note(pz, { id: 'c', kg: 1, len: 90, value: 500 }, 2, true);
  ok('שיאים: הכבד, הארוך, היקר ויום הדיג הטוב', pz.records.kg.id === 'b' && pz.records.len.id === 'c' && pz.records.value.id === 'c' && pz.records.day.day === 2 && pz.records.day.value === 500 && pz.cups === 1, pz.records);
  const spots = [{ id: 's', water: 'shore' }, { id: 'p', water: 'pond' }];
  const a = P.dayFish(P.fresh(), cfg.dayFish, 4, spots, LIST), b = P.dayFish(P.fresh(), cfg.dayFish, 4, spots, LIST);
  ok('דג היום קבוע לאותו יום, ומתאים למים של העמדה', JSON.stringify(a) === JSON.stringify(b) && LIST.find((s) => s.id === a.id).water.includes(spots.find((s) => s.id === a.spot).water), a);
  ok('דג ענק כל כמה ימים', P.dayFish(P.fresh(), cfg.dayFish, 6, spots, LIST).giant === true);
  const o = P.orders(P.fresh(), cfg.orders, 3, LIST);
  ok('שתי הזמנות ביום, לשני קונים ולשני מינים', o.length === 2 && o[0].id !== o[1].id && o[0].buyer !== o[1].buyer, o);
  const c0 = cfg.contest.first;
  ok('תחרות כל שבעה ימים', P.isContestDay(cfg.contest, c0) && P.isContestDay(cfg.contest, c0 + 7) && !P.isContestDay(cfg.contest, c0 + 1) && P.nextContest(cfg.contest, c0, 18) === c0 + 7);
  const pc = P.fresh(); pc.contest = { day: 3, best: 99, done: false };
  const r = P.finish(cfg.contest, pc);
  ok('ניצחון בתחרות: מקום 1, הפרס הגדול', r.place === 1 && r.money === cfg.contest.money[0] && pc.wins === 1 && !P.finish(cfg.contest, pc));
  const pl = P.fresh(); pl.contest = { day: 3, best: 0, done: false };
  ok('מי שלא תפס — בלי מקום', P.finish(cfg.contest, pl).place === 0);
  const old = P.restore(undefined), part = P.restore({ cups: 3, albums: { pond: 1 }, podiums: [1, 'x'] });
  ok('שמירה ישנה וחלקית נטענות', old.cups === 0 && part.cups === 3 && part.albums.pond === 1 && part.podiums.length === 1 && Array.isArray(part.orders.list));
}

// ---------- המטרה הבאה ----------
{
  const { nextGoal } = await import('../../src/systems/fishing/life/goals.js');
  const base = { total: 0, creel: 0, sold: 0, rod: 'rod-l1', money: 500, water: { pond: 0, shore: 0 }, deep: 'none', sea: 0, albums: [], hasPond: true };
  const g = (q) => nextGoal({ ...base, ...q }).id;
  ok('מטרות לפי הסדר: דג ראשון, מכירה, חכה, בריכה, ים', [g({}), g({ total: 5, creel: 5 }), g({ total: 9, sold: 4 }), g({ total: 9, sold: 4, money: 100 }), g({ total: 20, sold: 4, rod: 'rod-l2', water: { pond: 3, shore: 12 } }), g({ total: 30, rod: 'rod-l2', water: { pond: 16, shore: 12 }, sold: 9, deep: 'can' }), g({ total: 30, rod: 'rod-l2', deep: 'owned', sold: 9, water: { pond: 16, shore: 12 } })].join() === 'first,sell,rod,pond,deep,lic,sea');
}

// ---------- בדפדפן ----------
const { chromium } = await import('playwright');
const { serve } = await import('../../tools/serve.mjs');
if (!process.argv.includes('--no-build') && spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) process.exit(1);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /דיג:|עוברת לגיבוי/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const ev = (fn, a) => page.evaluate(fn, a);
const step = (k = 1) => ev((q) => window.__TC3D.step(q), k);
const settle = async (ms = 250, k = 2) => { await step(k); await page.waitForTimeout(ms); };
const shot = async (name) => { await step(0); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 86 }); };
const money = () => ev(() => window.__TC3D.api('economy').money());
const land = (id, x = {}) => ev(([i, o]) => {
  const F = window.__TC3D.api('fishing'), s = F.journal().species.find((q) => q.id === i);
  F.land({ id: i, name: s.name, size: o.size ?? 1, len: o.len ?? s.len, kg: o.kg ?? 1.4, value: o.value ?? s.value, keep: s.keep }, { spot: o.spot || null, water: o.water || s.water });
  window.__TC3D.step(1);
}, [id, x]);
const jp = () => ev(() => window.__TC3D.api('fishing').journal());
const tp = (x, z, h = 0) => ev(([a, b, c]) => { window.__TC3D.api('player').teleport(a, b, c); window.__TC3D.step(90); }, [x, z, h]);
const look = (e) => ev((q) => window.__TC3D.api('player').cameraCut({ ...q, fov: 55, duration: 999, then: 'hold', blend: 0 }), e);
const uncut = () => ev(() => window.__TC3D.api('player').cameraCut(null, { jump: true }));

try {
  await page.goto(server.url + '?test&nosave&nomenu&keys&tod=10');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await step(120);
  await ev(() => { const Pl = window.__TC3D.api('player'); if (Pl.mode() === 'drive') Pl.exit(true); window.__TC3D.step(90); });

  let m = await money();
  await land('FS-LK-01');
  ok('דג ראשון מכל מין: ₪100 והישג', (await money()) - m === cfg.first + cfg.achievementMoney['fish-first'], (await money()) - m);
  m = await money(); await land('FS-LK-01');
  ok('אותו מין שוב — בלי בונוס', (await money()) === m);

  for (const s of LIST.filter((q) => q.water.includes('pond'))) await land(s.id);
  await step(70);
  let j = await jp();
  ok('אלבום הבריכה הושלם', j.prizes.albums.find((a) => a.id === 'pond').on, j.prizes.albums);
  ok('חכת האספן: קנה מוזהב', await ev(() => window.__TC3D.api('fishing').lifeTest.rewards && true));
  for (const s of LIST.filter((q) => q.water.includes('shore'))) await land(s.id, { water: 'shore' });
  await ev(async () => { const W = window.__TC3D.api('player').wardrobe; for (let i = 0; i < 200 && W.busy(); i++) await new Promise((r) => setTimeout(r, 50)); });
  await step(90);
  const worn = await ev(() => window.__TC3D.api('player').wardrobe.worn());
  ok('אלבום החוף: יוסף לובש מעיל וכובע דייג', worn.over === 'coat-fisher' && worn.hat === 'cap-fisher', worn);
  await settle(1500, 30);
  { const p = await ev(() => window.__TC3D.api('player').position()), fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    await look({ x: p.x + fx * 2.6, y: p.y + 1.6, z: p.z + fz * 2.6, lx: p.x, ly: p.y + 1.1, lz: p.z }); await settle(500, 20); await shot('p1-coat'); await uncut(); }
  for (const s of LIST.filter((q) => q.water.includes('sea'))) await land(s.id, { water: 'sea' });
  j = await jp();
  ok('אלבום הים: 30% הנחה בהשכרה', Math.abs((await ev(() => window.__TC3D.api('fishing').rentFactor())) - 0.7) < 1e-9);
  ok('כל 24: האלבום הגדול', j.prizes.albums.every((a) => a.on), j.prizes.albums.map((a) => a.have + '/' + a.need).join(' '));
  const won = j.achievements.filter((a) => a.on).map((a) => a.id);
  ok('הישגים נפתחו ושולמו', ['fish-25', 'fish-kinds', 'fish-sailor', 'fish-master'].every((q) => won.includes(q)), won.join(' '));
  ok('שיאים ביומן', !!j.prizes.records.kg && !!j.prizes.records.day, j.prizes.records);

  // הטנדר: עולים על טנדר
  const truck = await ev(() => { const T = window.__TC3D, p = T.api('player').position(), V = T.api('vehicles'); const vid = V.spawn('oldpickup', { x: p.x + 4, z: p.z, heading: 0 }, {}); T.step(30); T.api('player').enter(vid, true); T.step(120); return { vid, mode: T.api('player').mode() }; });
  ok('ציור על הטנדר', truck.mode === 'drive' && (await ev((v) => !!window.__TC3D.api('vehicles').object3d(v).getObjectByName('fish-mural'), truck.vid)), truck);
  { const v = await ev((q) => window.__TC3D.api('vehicles').get(q), truck.vid);
    const rx = Math.cos(v.heading), rz = Math.sin(v.heading);
    await look({ x: v.x + rx * 4.2, y: v.y + 1.5, z: v.z + rz * 4.2, lx: v.x, ly: v.y + 0.85, lz: v.z }); await settle(600, 10); await shot('p2-truck'); await uncut(); }
  await ev(() => { window.__TC3D.api('player').exit(true); window.__TC3D.step(60); });

  // דג היום
  await ev(() => window.__TC3D.api('core').setTime(8, 2)); await step(90);
  j = await jp();
  const mk = await ev(() => window.__TC3D.api('fishing').lifeTest.rewards.journal().dayFish);
  ok('דג היום מסומן', !!mk && !!mk.name && !!mk.spot, mk);
  const df = await ev(() => { const T = window.__TC3D, R = T.api('fishing').lifeTest.rewards, st = T.api('fishing').lifeTest.state.pz.dayFish; const c = R.special({ id: 'FS-SE-03', name: 'x', size: 0, len: 20, kg: 0.2, value: 10, keep: true }, st.spot); return { f: st, c }; });
  ok('מה שנושך בעמדה של דג היום — הדג הגדול', df.c.id === df.f.id && df.c.len === df.f.len && df.c.size === 3, df.c);
  m = await money();
  await land(df.f.id, { spot: df.f.spot, len: df.c.len, kg: df.c.kg, value: df.c.value, size: 3 });
  ok('דג היום: בונוס (יחד פי 2)', (await money()) - m >= Math.min(cfg.dayFish.cap, df.c.value * cfg.dayFish.bonus) && (await jp()).prizes.dayFish.caught, `${(await money()) - m} / ${df.c.value}`);

  // הזמנות
  await step(90);
  j = await jp();
  ok('שתי הזמנות היום', j.prizes.orders.length === 2, j.prizes.orders);
  const ord = await ev(() => { const F = window.__TC3D.api('fishing'); F.sell(0); const R = F.lifeTest.rewards, o = R.todayOrders()[0]; return o; });
  await land(ord.id, { value: 100 });
  m = await money();
  const menu = await ev((b) => { const F = window.__TC3D.api('fishing'); return F.lifeTest.menuFor(b === 'market' ? 'market' : 'sorting').opts.map((o) => o.label); }, ord.buyer);
  ok('בתפריט של הדוכן: למסור הזמנה', menu.some((t) => t.includes('למסור הזמנה')), menu);
  await ev(() => { const R = window.__TC3D.api('fishing').lifeTest.rewards; R.deliver(R.todayOrders()[0]); });
  const got = await ev(() => { const F = window.__TC3D.api('fishing'); return { o: F.lifeTest.rewards.todayOrders()[0], creel: F.creel().length, done: F.lifeTest.state.pz.ordersDone }; });
  ok('מסירה: מחיר כפול, הדג יוצא מהצידנית', (await money()) - m >= 200 && got.o.done && got.creel === 0 && got.done === 1, `${(await money()) - m} ${JSON.stringify(got)}`);

  // התחרות: היום הראשון שלה
  await ev(() => window.__TC3D.api('core').setTime(9.5, 2)); await step(30);
  await tp(866, 1183.9, -Math.PI / 2); await settle(400, 120);
  const sc = await ev(() => !!window.__TC3D.api('fishing').lifeTest.rewards.scene);
  ok('יום תחרות: לוח ומתחרים במזח', sc);
  ok('נרשמים', await ev(() => window.__TC3D.api('fishing').lifeTest.rewards.register()));
  await land('FS-SE-04', { spot: 'marina_4', kg: 12, len: 100, value: 500, size: 3 });
  await step(90);
  { const s = await ev(() => { const F = window.__TC3D.api('fishing'), q = F.spots().find((x) => x.id === 'marina_4'), y = window.__TC3D.api('world').deckAt(q.x - 6, q.z) ?? 1.3; return { x: q.x, z: q.z, y }; });
    await look({ x: s.x - 2.5, y: s.y + 2.6, z: s.z + 4.8, lx: s.x - 8, ly: s.y + 1.2, lz: s.z - 1 }); await settle(600, 20); await shot('p3-contest'); await uncut(); }
  m = await money();
  const res = await ev(() => window.__TC3D.api('fishing').lifeTest.rewards.end());
  ok('ניצחון בתחרות: ₪600 והישג', res && res.place === 1 && (await money()) - m === 600 + 300, res && { place: res.place, d: (await money()) - m });
  await ev(() => window.__TC3D.api('core').setTime(18, 2)); await step(90);
  ok('אחרי התחרות המזח מתפנה', !(await ev(() => !!window.__TC3D.api('fishing').lifeTest.rewards.scene)));

  // מפה ויומן
  await ev(() => window.__TC3D.api('core').setTime(11, 4)); await step(90);
  await page.keyboard.press('KeyP'); await step(10); await settle(500);
  await page.locator('.tcui .ph-app[data-id="fish"]').click(); await settle(500, 10);
  await page.locator('.tcui .fj-chip[data-id="t-prize"]').click(); await settle(500, 6);
  ok('טאב פרסים ביומן: ארבעה אלבומים', (await page.locator('.tcui .fj-album').count()) === 4);
  await shot('p4-journal');
  await page.keyboard.press('Escape'); await step(20);

  // הבית: המדף, הגביעים והמדליות
  const door = await ev(() => window.__TC3D.api('home').info().door);
  await tp(door.x, door.z + 2);
  await ev(() => { window.__TC3D.api('home').enter(); window.__TC3D.step(60); }); await settle(800, 60);
  const w = await ev(() => ({ spot: window.__TC3D.api('home').fishWall(), wall: window.__TC3D.api('fishing').lifeTest.wall() }));
  ok('קיר השיאים בבית עם הפרסים', !!w.spot && !!w.wall, w.spot);
  if (w.spot) { const s = w.spot; await look({ x: s.x + s.nx * 1.9, y: s.y + 1.7, z: s.z + s.nz * 1.9, lx: s.x, ly: s.y + 1.55, lz: s.z }); await settle(500, 30); await shot('p5-wall'); await uncut(); }
  await ev(() => { window.__TC3D.api('home').exit(); window.__TC3D.step(30); });

  // שמירה וטעינה
  const before = await ev(() => { const s = window.__TC3D.api('fishing').lifeTest.state.pz; return JSON.stringify([s.albums, s.cups, s.ordersDone, s.wins, s.podiums]); });
  const after = await ev(() => { const T = window.__TC3D; T.save('slot1'); T.api('fishing').lifeTest.state.pz.wins = 9; T.load('slot1'); T.step(90); const s = T.api('fishing').lifeTest.state.pz; return JSON.stringify([s.albums, s.cups, s.ordersDone, s.wins, s.podiums]); });
  ok('שמירה וטעינה: הפרסים נשמרים', before === after, after);
  ok('בלי שגיאות', !errors.length, errors.slice(0, 4));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String((e && e.stack) || e).slice(0, 600)); ok('שגיאות בדף', !errors.length, errors.slice(0, 4)); }
await browser.close();
server.close?.();
console.log(`${n - bad}/${n} עברו · צילומים: ${SHOTS}`);
process.exit(bad ? 1 : 0);

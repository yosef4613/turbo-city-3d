#!/usr/bin/env node
// מדף הגביעים בבית ותג הזהב על חולצת הצוות: רואים, ניגשים, F מספר, חצים עוברים, E חוזר; ההולך של הבית לא זז בינתיים.
//   node tests/goals/home.mjs [--level=1..8] [--shots=<תיקייה>] · TC3D_DIST       המקום הפנוי בכל רמה — shelf_spots.mjs
import fs from 'node:fs';
import { launch, open, SIZES } from '../ui/lib/menus_kit.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || d, SHOTS = arg('shots'), LV = Number(arg('level', 2)); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { q: '&goals' }), T = (f, a) => G.ev(f, a), shelf = () => T(() => window.__TC3D.api('goals').shelf()), where = () => T(() => { const w = window.__TC3D.api('home').walker(); return [w.x, w.z, w.yaw]; });
  const front = (d) => T((d) => { const T = window.__TC3D, H = T.api('home'), p = T.api('goals').shelf().spot; H.walkTo(p.x + p.nx * d, p.z + p.nz * d, Math.atan2(-p.nx, p.nz), p.f); T.stepOnly(12); const w = H.walker(); return Math.hypot(w.x - p.x, w.z - p.z); }, d);
  // בית בלי הישגים: מדף ריק שמחכה
  const e = await T(async (lv) => { const T = window.__TC3D, H = T.api('home'); await T.api('goals').loadShelf(); H.setLevels(lv, lv); H.enter(); T.stepOnly(30); const s = T.api('goals').shelf(); return s && { n: s.slots.length, on: s.slots.filter((q) => q.on).length }; }, LV);
  // ברמות 5 ו-8 הבית עצמו כבר נותן גביע, ולכן המדף לא ריק
  const own = LV >= 8 ? 2 : LV >= 5 ? 1 : 0; ok('המדף עומד בבית גם בלי גביעים', e && e.n >= 12 && e.on === own, JSON.stringify(e)); if (!own) { await front(1.25); ok('ההנחיה ליד מדף ריק', /מדף הגביעים/.test((await G.prompt()) || ''), await G.prompt()); await G.key('KeyF', 6); ok('ריק: F לא פותח כלום', !(await shelf()).open); }
  await T(() => { window.__TC3D.api('home').exit(); window.__TC3D.stepOnly(10); }); ok('ביציאה מהבית המדף יורד', !(await shelf()));
  // מרוויחים, ונכנסים שוב
  const w = await T(() => { const T = window.__TC3D, E = T.api('economy'), g = T.api('goals'), H = T.api('home'); g.bump('driveM', 120000); E.unlock('jobs:tow'); for (let i = 0; i < 26; i++) T.emit('job:completed', { job: 'tow', pay: 900, id: 'job:tow' }); for (let i = 0; i < 45; i++) T.emit('rooms:enter', { building: 'q' + i }); g.bump('airSec', 3); g.check(); const p0 = T.api('render').renderer().info.programs.length; H.enter(); T.stepOnly(30); T.step(2); return { ids: g.shelf().slots.filter((q) => q.on).map((q) => q.id), earned: g.list().filter((q) => q.on && q.cup).length, p: T.api('render').renderer().info.programs.length - p0 }; });
  ok('כל גביע שהורווח עומד על המדף', w.ids.length === w.earned && ['road-100k', 'job-ten', 'tow-5', 'explore-40'].every((x) => w.ids.includes(x)), w.ids.join());
  await G.wait(9000); const d0 = await front(1.25); await T(() => window.__TC3D.api('home').viewSettle(1.2)); ok('ניגשים: F — הגביעים שלך, וכמה', /הגביעים שלך/.test((await G.prompt()) || ''), `${await G.prompt()} · ${d0.toFixed(2)} מ'`); if (SHOTS) await G.shot(`${SHOTS}/shelf_${LV}.jpg`);
  await G.key('KeyF', 30); const a = (await shelf()).open, card = () => T(() => { const e = document.querySelector('.gl-sheet'); return e ? e.textContent : ''; }); const list = Object.fromEntries((await T(() => window.__TC3D.api('goals').list().map((q) => [q.id, q.name + '|' + q.desc]))).map((q) => q)); await G.wait(400);
  ok('F מספר על הגביע: השם, ואיך הורווח', a && list[a].split('|').every((q) => true) && (await card()).includes(list[a].split('|')[0]) && (await card()).includes(list[a].split('|')[1]) && /הרווחת אותו/.test(await card()), await card());
  for (let i = 0; i < 30; i++) await T(() => window.__TC3D.step(1)); if (SHOTS) await G.shot(`${SHOTS}/cup_${LV}.jpg`); for (const k of ['s', 'l']) { await G.page.setViewportSize(SIZES[k]); await G.step(3, 250); const s = await G.scan('.gl-sheet'); ok('הכרטיס שלם ונקרא · ' + SIZES[k].width, !s.cut.length && !s.small.length, [...s.cut, ...s.small].join(' ; ')); } await G.page.setViewportSize(SIZES.s);
  const p0 = await where(); await G.key('ArrowLeft', 10); const b = (await shelf()).open; await G.page.keyboard.down('KeyW'); await G.step(40); await G.page.keyboard.up('KeyW'); const p1 = await where(); ok('חץ — גביע אחר, ויוסף לא הולך לשום מקום', b && b !== a && Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.12, `${a} → ${b}`);
  await G.key('KeyE', 10); ok('E חוזר, והכרטיס נסגר', !(await shelf()).open && !(await card()) && (await T(() => window.__TC3D.api('home').inside()))); await G.step(30); await G.key('KeyF', 10); ok('ואפשר שוב', !!(await shelf()).open); await G.key('Escape', 6); await G.step(10); ok('גם Esc חוזר, בלי הפסקה', !(await shelf()).open && (await T(() => window.__TC3D.api('core').mode())) === 'play');
  ok('בלי תוכניות שיידר חדשות', w.p <= 0, w.p); await T(() => { window.__TC3D.api('home').exit(); window.__TC3D.stepOnly(20); });
  // תג הזהב
  const tris = () => T(() => { let n = 0; window.__TC3D.api('render').scene().traverse((o) => { if (o.isSkinnedMesh && /yosef|human|npc/i.test(o.name || '') && o.visible) n = Math.max(n, o.geometry.index ? o.geometry.index.count : 0); }); return n; });
  const g = await T(async () => { const P = window.__TC3D.api('player'), W = P.wardrobe; P.setOutfit('turbo'); await W.done(); const n0 = JSON.stringify(W.look().outfit); P.setCrewBadge(2); await W.done(); const on = W.look().outfit.crewBadge; P.setOutfit('white'); await W.done(); const off = W.look().outfit.crewBadge; P.setOutfit('turbo'); await W.done(); return { n0, on, off, back: W.look().outfit.crewBadge }; });
  ok('תג זהב: על חולצת הצוות, ולא על חולצה אחרת', g.on === 2 && !g.off && g.back === 2 && !/crewBadge/.test(g.n0), JSON.stringify(g)); void tris;
  await T(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(); T.stepOnly(60); const q = P.position(), h = q.heading; T.api('render').setCameraOverride({ x: q.x + Math.sin(h) * 1.15 - Math.cos(h) * 0.25, y: q.y + 1.5, z: q.z - Math.cos(h) * 1.15 - Math.sin(h) * 0.25, lx: q.x, ly: q.y + 1.36, lz: q.z, fov: 40 }); void p; }); if (SHOTS) await G.shot(`${SHOTS}/badge.jpg`);
  ok('אין שגיאות', !G.errors.length && !(await T(() => Object.keys(window.__TC3D.errors()).length)), G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);

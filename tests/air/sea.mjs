#!/usr/bin/env node
// מטוס הים (שלדג): עולים מהמזח, מתרחקים, ממריאים מהמים, נוחתים עליהם, מתקרבים למזח ויורדים אליו, עולים על החוף, ושמירה. מקשים אמיתיים (keydown/keyup).
// TC3D_DIST=<בנייה> node tests/air/sea.mjs [dock] [beach] [others] [save] — בלי שמות: הכול
import { start, ok, finish, SHOTS, argv } from './lib.mjs';
const want = argv.filter((a) => !a.startsWith('-')), on = (n) => !want.length || want.includes(n);
const S = await start(), KEY = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', climb: 'ShiftLeft', sink: 'Space', use: 'KeyE', mode: 'KeyF' };
async function game() {
  const { page, errors } = await S.open('?test&keys&nosave&nomenu&seed=7&quality=low&tod=12');
  await page.evaluate((KEY) => {
    window.T = __TC3D; window.V = T.api('vehicles'); window.A = V.air; window.P = T.api('player'); P.exit(); T.stepOnly(90); T.api('air').grant('LIC-14'); T.api('air').grant('LIC-16'); T.api('economy').add(200000, 'test'); T.emit('story:chapter', { chapter: 6, title: 'בדיקה' }); T.stepOnly(2);
    window.toasts = []; const U = T.api('ui'), t0 = U.toast; U.toast = (t, o) => { toasts.push(t); return t0.call(U, t, o); };
    const held = new Set(), send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: KEY[k], bubbles: true }));
    window.keys = (ks) => { for (const k of [...held]) if (!ks.includes(k)) { send('keyup', k); held.delete(k); } for (const k of ks) if (!held.has(k)) { send('keydown', k); held.add(k); } };
    window.st = () => { const id = A.current(); return id ? A.state(id) : { foot: P.position() }; };
    window.hold = (ks, sec) => { keys(ks); T.engine.loop.step(Math.round(sec * 60), false); return st(); };
    window.tap = (k) => { keys([k]); T.engine.loop.step(2, false); keys([]); T.engine.loop.step(20, false); return st(); };
    // טייס: פונה אל נקודה או כיוון, מחזיק מהירות, עד ש-until(מצב)
    window.pilot = ({ x, z, h, kmh, more = [], max = 60, until }) => { const stop = new Function('s', 'return ' + until); let s = st(), t = 0, m = { d: 0 }; for (; t < max && !stop(s); t += 0.15) { const w = h != null ? h : Math.atan2(x - s.x, -(z - s.z)), a = Math.atan2(Math.sin(w - s.heading), Math.cos(w - s.heading)), k = [...more]; if (a > 0.07) k.push('right'); else if (a < -0.07) k.push('left'); if (kmh != null) { if (s.kmh < kmh - 1) k.push('up'); else if (s.kmh > kmh + 2 && s.thr > 0.02) k.push('down'); } keys(k); T.engine.loop.step(9, false); s = st(); if (s.damage > m.d) m.d = s.damage; } keys([]); T.engine.loop.step(1, false); return { ...st(), t: Math.round(t), timeout: t >= max }; };
  }, KEY);
  return { page, errors, ev: (f, a) => page.evaluate(f, a), shot: async (n) => { await page.evaluate(() => T.step(3)); await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 30000 }).catch(() => {}); } };
}
const info = (s) => JSON.stringify({ x: s.x, y: s.y, z: s.z, kmh: s.kmh, agl: s.agl, ground: s.ground, water: s.water, gear: s.gear, dmg: s.damage, t: s.t });

if (on('dock')) {
  const g = await game(); let s;
  const id = await g.ev(() => { P.teleport(835.2, 1590, -Math.PI / 2); T.stepOnly(120); const id = A.spawn('plane_sea', { x: 829.2, y: 0, z: 1590, heading: Math.PI / 2 }); T.stepOnly(10); return id; });
  ok('מטוס הים צף ליד מזח הטיילת', await g.ev((id) => A.afloat(id) && A.state(id).y < 0, id)); s = await g.ev(() => tap('use')); ok('E מהמזח — עולים', s.vid === id, info(s)); if (!s.vid) { await g.shot('fail_dock'); }
  s = await g.ev(() => hold(['down'], 14)); ok('S — מתרחקים מהמזח אחורה', s.x < 818 && s.water, info(s)); const c = await g.ev(() => { T.step(6); const c = document.querySelector('.airhud .coach.on'); return c ? c.textContent : ''; }); ok('על המסך כתוב מה עושים על המים', /על המים/.test(c), c);
  s = await g.ev(() => pilot({ h: -Math.PI / 2, kmh: 16, max: 40, until: 'Math.abs(s.heading + Math.PI / 2) < 0.1' })); ok('מסתובבים על המים, מערבה אל הים', !s.timeout && s.water, info(s));
  await g.ev(() => pilot({ h: -Math.PI / 2, more: ['up'], max: 12, until: 's.kmh > 55' })); await g.shot('sea_run'); s = await g.ev(() => pilot({ h: -Math.PI / 2, more: ['up', 'climb'], max: 25, until: 's.agl > 20' })); ok('W ו-Shift — ממריאים מהמים', !s.timeout && !s.ground && s.gear === 0, info(s)); await g.shot('sea_air');
  await g.ev(() => tap('use')); ok('באוויר E לא מוציא', await g.ev(() => !!A.current()));
  s = await g.ev(() => pilot({ x: 680, z: 2330, kmh: 120, max: 60, until: 'Math.hypot(s.x - 680, s.z - 2330) < 60' })); s = await g.ev(() => pilot({ x: 690, z: 2000, kmh: 110, max: 40, until: 'Math.abs(s.heading) < 0.12' })); s = await g.ev(() => pilot({ h: 0, kmh: 0, more: ['sink'], max: 60, until: 's.ground' })); ok('רווח — נוחתים על המים, בלי נזק', s.ground && s.water && s.damage === 0, info(s)); await g.shot('sea_land');
  s = await g.ev(() => pilot({ h: 0, more: ['down'], max: 40, until: 's.kmh < 3' })); ok('S — נעצרים על המים', s.kmh < 3 && s.water, info(s)); s = await g.ev(() => hold([], 3)); s = await g.ev(() => tap('use')); const w = await g.ev(() => toasts.slice(-1)[0]); ok('בלב הים E מסביר מה לעשות, ולא זורק למים', !!s.vid && /מזח/.test(w || ''), w); ok('לא חוזרים לבד למנחת', !!s.vid && s.water);
  for (const [x, z] of [[700, 1700], [740, 1610], [790, 1590]]) s = await g.ev(([x, z]) => pilot({ x, z, kmh: 40, max: 90, until: `Math.hypot(s.x - ${x}, s.z - ${z}) < 22` }), [x, z]); s = await g.ev(() => pilot({ x: 836, z: 1590, kmh: 9, max: 60, until: 's.x > 829 || (s.x > 826 && s.kmh < 1)' })); s = await g.ev(() => hold([], 5)); ok('מתקרבים למזח ונעצרים מולו, לא מתחתיו', s.x > 824 && s.x < 832 && s.water && s.damage === 0, info(s)); await g.shot('sea_dock');
  s = await g.ev(() => tap('use')); ok('E ליד המזח — יורדים על המזח', s.foot && s.foot.y > 1.8 && s.foot.x > 832, JSON.stringify(s.foot)); s = await g.ev(() => hold([], 2)); ok('ונשארים עליו', s.foot && s.foot.y > 1.8); await g.shot('sea_pier'); s = await g.ev(() => tap('use')); ok('E — חוזרים למטוס', s.vid === id);
  ok('בלי שגיאות (מזח)', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('beach')) {
  const g = await game(); let s = await g.ev(() => { P.teleport(760, 3600, 0); T.stepOnly(60); const id = A.spawn('plane_sea', 'sea_airport'); P.enter(id, true); T.stepOnly(10); return st(); }); ok('המעגן שמול המסלול', s.water && s.vid, info(s));
  s = await g.ev(() => pilot({ x: 780, z: 3600, kmh: 22, max: 90, until: '!s.water && s.y > 1.2' })); ok('עולים מהמים על החוף, עם הגלגלים', !s.timeout && !s.water && s.ground && s.gear === 1 && s.damage === 0 && s.y > 1, info(s)); await g.shot('sea_beach');
  s = await g.ev(() => pilot({ x: 1000, z: 3600, kmh: 30, max: 90, until: 's.x > 965' })); ok('ומשם מסיעים עד המסלול', !s.timeout && s.damage === 0, info(s)); s = await g.ev(() => pilot({ h: Math.PI / 2, more: ['up', 'climb'], max: 25, until: 's.agl > 16' })); ok('וממריאים ממנו', !s.ground && !s.timeout, info(s));
  ok('בלי שגיאות (חוף)', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('others')) { // שאר הכלים: מעל המים הכול כמו קודם
  const g = await game(); const r = await g.ev(() => { P.teleport(880, 1590, 0); T.stepOnly(60); const out = {}; for (const type of ['plane_light', 'heli_light']) { const id = A.spawn(type, { x: 660, z: 2350, heading: 0, alt: 25 }); P.enter(id, true); T.stepOnly(5); let lo = 99, warn = false; keys(['sink']); for (let i = 0; i < 60; i++) { T.engine.loop.step(10, false); const s = st(); lo = Math.min(lo, s.agl); warn = warn || s.warn === 'water'; if (s.warn === 'water') { T.engine.loop.step(60, false); lo = Math.min(lo, st().agl); break; } } keys([]); out[type] = { lo, warn, ground: st().ground, in: !!A.current() }; A.recover(id); T.stepOnly(30); P.exit(true); T.stepOnly(5); V.despawn(id); T.stepOnly(5); }
    out.pads = ['plane', 'heli', 'sea'].map((k) => A.nearestPad(812, 1590, k).kind); out.at = A.padAt(829, 1590); return out; });
  ok('מטוס רגיל ומסוק לא יורדים על המים', ['plane_light', 'heli_light'].every((k) => r[k].lo > 1.7 && r[k].warn && !r[k].ground), JSON.stringify(r)); ok('המעגן לא מתערב במנחתים של האחרים', r.pads[0] !== 'sea' && r.pads[1] === 'heli' && r.pads[2] === 'sea' && !r.at, r.pads.join());
  const q = await g.ev(() => { A.setMode('real'); const id = A.spawn('plane_sea', { x: 700, z: 2300, heading: 0, alt: 14 }); P.enter(id, true); T.stepOnly(5); let s = st(), t = 0; for (; t < 60 && !s.ground; t += 0.1) { keys([...(s.kmh > 92 && s.thr > 0.02 ? ['down'] : s.kmh < 84 ? ['up'] : []), ...(s.vs > (s.agl > 5 ? -2 : -0.9) ? ['sink'] : [])]); T.engine.loop.step(6, false); s = st(); } s = hold(['down'], 14); A.setMode('easy'); return s; }); ok('מצב אמיתי: נוחתים ונעצרים על המים', q.ground && q.water && q.damage < 0.2 && q.kmh < 4, info(q));
  ok('בלי שגיאות (אחרים)', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
if (on('save')) { // מטוס ים שלך חונה ליד המזח: נשמר ונטען שם, אחד ולא שניים
  const g = await game(); const r = await g.ev(async () => { const M = T.api('air'), b = M.buy('shaldag', {}); P.teleport(2384, 3462, 0); T.stepOnly(60); for (let i = 0; i < 100 && !(M.owned()[0] || {}).vid; i++) { T.stepOnly(10); await new Promise((q) => setTimeout(q, 30)); } M.pullOut(b.id); T.stepOnly(480); const vid = M.owned()[0].vid; P.enter(vid, true); V.teleport(vid, { x: 829.2, y: 0, z: 1590, heading: Math.PI / 2 }); T.stepOnly(30); const a = st(); tap('use'); T.stepOnly(30); T.save('sea'); const foot = P.position(); T.load('sea'); T.stepOnly(200); const L = V.list(true).map((v) => V.get(v.id || v)).filter((v) => v && v.type === 'plane_sea').map((v) => [Math.round(v.x), Math.round(v.z), +v.y.toFixed(1)]); return { a, buy: b, foot, at: M.owned()[0].at, L, mode: P.mode() }; });
  ok('קנייה במחיר הנכון', r.buy.ok && r.buy.price === 17500); ok('אחרי הטעינה: מטוס אחד, על המים ליד המזח', r.L.length === 1 && Math.abs(r.L[0][0] - 829) < 3 && r.L[0][2] < 0, JSON.stringify({ L: r.L, at: r.at, foot: r.foot })); ok('בלי שגיאות (שמירה)', !g.errors.length, g.errors.slice(0, 2).join(' | ')); await g.page.close();
}
await S.close(); finish();

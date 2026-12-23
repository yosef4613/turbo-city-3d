#!/usr/bin/env node
// "טורבו אוויר" — בדיקה עם מקשים אמיתיים: נכנסים לאולם בהליכה, בודקים כלי, מחליפים צבע, קונים, יוצאים לרחבה בהליכה, מוציאים מההאנגר, עולים, ושמירות.
// TC3D_DIST=<בנייה> node tests/air/shop.mjs [--part buy|hangar|school|exam|save|home] (בלי part — הכול)
import { start, ok, finish, argv, SHOTS } from './lib.mjs'; import path from 'node:path';
const only = argv.includes('--part') ? argv[argv.indexOf('--part') + 1].split(',') : null, want = (p) => !only || only.includes(p);
const S = await start();
async function open() {
  const { page, errors } = await S.open('?test&keys&budget&blur=0&nosave&nomenu&seed=7&quality=low&rq=low&tod=12', { width: 800, height: 450 }); page.errs = errors; await page.addStyleTag({ content: '.tcui .hint{}' });
  await page.evaluate(() => { const T = window.__TC3D; window.__ST = (n) => T.engine.loop.step(n, false); T.api('economy').add(150000, 'test'); T.emit('story:chapter', { chapter: 6, title: 'בדיקה' }); });
  page.key = async (k, n = 2) => { await page.keyboard.down(k); await page.evaluate((n) => window.__ST(n), n); await page.keyboard.up(k); await page.evaluate(() => window.__ST(2)); };
  page.hold = async (k, sec, until) => { await page.keyboard.down(k); let r = null; for (let i = 0; i < sec * 4; i++) { await page.evaluate(() => window.__ST(15)); if (until && (r = await page.evaluate(until))) break; } await page.keyboard.up(k); await page.evaluate(() => window.__ST(2)); return r; };
  page.steps = (n) => page.evaluate((n) => window.__ST(n), n); page.air = (f, ...a) => page.evaluate(([f, a]) => window.__TC3D.api('air')[f](...a), [f, a]); page.rooms = async (f, ...a) => { const r = await page.evaluate(([f, a]) => window.__TC3D.api('city').rooms()[f](...a), [f, a]); if (f === 'walkTo') await page.evaluate(() => window.__TC3D.render()); return r; }; // render: החדר הנוכחי מתעדכן בפריים
  page.wait = async (fn, sec = 10, arg) => { for (let i = 0; i < sec * 10; i++) { const r = await page.evaluate(fn, arg); if (r) return r; await page.evaluate(() => window.__ST(6)); await page.waitForTimeout(20); } return null; };
  page.shot = async (n) => { if (!argv.includes('--shots') && !n.startsWith('fail')) return; await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 78 }); };
  page.tp = (x, z, h) => page.evaluate(([x, z, h]) => { const T = window.__TC3D; if (T.api('player').mode() === 'drive') T.api('player').exit(true); window.__ST(30); T.api('player').teleport(x, z, h); window.__ST(20); }, [x, z, h]);
  return page;
}
const PANEL = () => { const P = document.querySelector('.airp:not(.out)'); return P ? { t: P.querySelector('.airp-t').textContent, on: P.querySelector('.airp-r.on') && P.querySelector('.airp-r.on').dataset.id, off: [...P.querySelectorAll('.airp-r.off')].map((e) => e.dataset.id) } : null; };
async function part(name, fn) { if (!want(name)) return; const p = await open(); try { await fn(p); ok(name + ': בלי שגיאות', !p.errs.length, p.errs.slice(0, 3).join(' | ')); } catch (e) { ok(name, false, e.message.slice(0, 300)); await p.shot('fail_' + name).catch(() => {}); } await p.close(); }
const jobs = { async push(p) { await p; } };

await jobs.push(part('buy', async (p) => {
  await p.tp(2318, 3386, Math.PI); const st = await p.hold('KeyW', 12, () => window.__TC3D.api('city').rooms().state() !== 'out'); ok('נכנסים לאולם בהליכה, בלי כפתור', st);
  ok('האולם נפתח', await p.wait(() => window.__TC3D.api('city').rooms().inside(), 20) && (await p.rooms('building')) === 'airhall');
  const a = (await p.rooms('actions')).find((q) => q.id === 'see_ruach'); await p.rooms('walkTo', a.x, a.z, 0, 0); await p.steps(10); await p.key('KeyF'); await p.steps(60); let P = await p.evaluate(PANEL); ok('F ליד המסוק פותח את מסך הכלי', P && /רוח/.test(P.t), JSON.stringify(P)); await p.shot('panel');
  await p.key('ArrowLeft'); await p.key('ArrowLeft'); const col = await p.evaluate(() => document.querySelector('.airp-r.swatch .airp-l b').textContent); ok('החצים מחליפים צבע', col && col !== 'לבן פנינה', col);
  const m0 = await p.evaluate(() => window.__TC3D.api('economy').money()); for (let i = 0; i < 3; i++) await p.key('ArrowDown'); P = await p.evaluate(PANEL); ok('↓ מגיע לקנייה', P.on === 'buy', P.on); await p.key('KeyF'); const own = await p.air('owned'), m1 = await p.evaluate(() => window.__TC3D.api('economy').money());
  ok('F קונה: כלי אחד, במחיר הנכון', own.length === 1 && own[0].m === 'ruach' && m0 - m1 === 14500, `${m0 - m1}`); ok('הצבע שנבחר נשמר על הכלי', own[0] && own[0].color !== '#F2F1EC', own[0] && own[0].color); ok('המסך נסגר והשליטה חוזרת', !(await p.evaluate(PANEL)));
  await p.rooms('walkTo', 0, -40.5, 0, 0); await p.steps(5); const out = await p.hold('KeyW', 10, () => window.__TC3D.api('city').rooms().state() === 'out'); await p.steps(40); const q = await p.evaluate(() => window.__TC3D.api('player').position()); ok('יוצאים בהליכה לרחבה, בדלת הדרומית', out && q.z > 3440, `${Math.round(q.x)},${Math.round(q.z)}`);
  await p.wait(() => window.__TC3D.api('air').owned()[0].vid, 5); const o = (await p.air('owned'))[0], v = await p.evaluate((id) => window.__TC3D.api('vehicles').get(id), o.vid); ok('הכלי באמת עומד בהאנגר', v && v.x > 2362 && v.x < 2422 && v.z > 3408 && v.z < 3442, v && `${v.x},${v.z}`); await p.shot('apron');
}));

await jobs.push(part('hangar', async (p) => {
  await p.air('grant', 'LIC-14'); await p.air('grant', 'LIC-16'); await p.air('buy', 'ruach', { color: '#C8312B' }); await p.air('buy', 'shachaf', {}); await p.tp(2369.5, 3437, 0); await p.wait(() => window.__TC3D.api('air').owned().every((o) => o.vid), 6);
  await p.hold('KeyW', 5, () => /לרחבה/.test(window.__TC3D.api('air').info().prompt)); ok('ליד הכלי: F להוציא לרחבה', /לרחבה/.test((await p.air('info')).prompt), (await p.air('info')).prompt); await p.key('KeyF'); ok('הגורר זז', (await p.air('info')).moving === 1);
  await p.wait(() => window.__TC3D.api('air').info().moving === 0, 12); const o = (await p.air('owned'))[0], v = await p.evaluate((id) => window.__TC3D.api('vehicles').get(id), o.vid); ok('הכלי הגיע לרחבה', Math.abs(v.z - 3464) < 1 && typeof o.at === 'object', `${v.x},${v.z}`); await p.shot('pulled');
  await p.tp(v.x + 2.4, v.z - 1, -Math.PI / 2); await p.key('KeyE'); await p.steps(60); ok('E: עולים לכלי שלך', (await p.evaluate(() => window.__TC3D.api('player').vehicle())) === o.vid);
  await p.hold('ShiftLeft', 5); const s = await p.evaluate((id) => window.__TC3D.api('vehicles').air.state(id), o.vid); ok('ממריאים', s.agl > 3, `גובה ${s.agl}`); await p.shot('fly'); await p.hold('Space', 12, () => { const a = window.__TC3D.api('vehicles').air, c = a.current(); return c && a.state(c).ground; }); await p.steps(60); await p.key('KeyE'); await p.steps(40); ok('נוחתים ויורדים', (await p.evaluate(() => window.__TC3D.api('player').mode())) === 'foot');
  await p.steps(30); const w = (await p.air('info')).prompt; ok('ליד הכלי בחוץ: תפריט', /האנגר/.test(w), w); await p.key('KeyF'); await p.steps(5); ok('בתפריט: להחזיר, לצבוע, למכור', ((await p.air('info')).menu || []).join().match(/להחזיר.*צבע.*למכור/), String((await p.air('info')).menu)); await p.evaluate(() => window.__TC3D.api('ui').closeChoice()); await p.steps(5);
  const m0 = await p.evaluate(() => window.__TC3D.api('economy').money()), r = await p.evaluate((id) => window.__TC3D.api('air').sell(id), (await p.air('owned'))[1].id), m1 = await p.evaluate(() => window.__TC3D.api('economy').money()); ok('מכירה מחזירה 60%', r.ok && m1 - m0 === 6600, String(m1 - m0)); ok('הכלי שנמכר נעלם', (await p.air('owned')).length === 1);
}));

await jobs.push(part('school', async (p) => {
  await p.rooms('enter', 'airhall', { force: true }); await p.wait(() => window.__TC3D.api('city').rooms().inside(), 15); await p.rooms('walkTo', 31, -14.2, 0, 0); await p.steps(10); ok('בלי עיוני אין מעשי', (await p.air('start', 'exam', 'plane')).ok === false); await p.key('KeyF'); await p.steps(20); let n = 0;
  await p.evaluate(() => { const T = window.__TC3D, m = T.api('city').rooms().menu(); window.__q0 = m && m.title; }); ok('F במחשב: בחירת רישיון', /עיוני/.test(await p.evaluate(() => window.__q0 || '')));
  const cfg = await p.air('config'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((q) => q.offsetParent && /רישיון טייס קל/.test(q.textContent)); b && b.click(); }); await p.steps(20);
  for (let i = 0; i < cfg.quiz.ask; i++) { const t = await p.wait((i) => { const m = window.__TC3D.api('city').rooms().menu(); return m && new RegExp(`שאלה ${i + 1} `).test(m.title) ? m.title : null; }, 6, i); if (!t) break; const q = cfg.quiz.all.find((x) => t.includes(x.q)); await p.waitForTimeout(80); if (await p.evaluate((a) => { const b = [...document.querySelectorAll('button')].find((q) => q.offsetParent && q.textContent.includes(a)); if (b) b.click(); return !!b; }, q.a[q.ok])) n++; await p.steps(15); }
  ok('ארבע שאלות, תשובות נכונות', n === cfg.quiz.ask, String(n)); ok('העיוני עבר', await p.air('quizOk', 'LIC-14')); await p.rooms('walkTo', 27.6, -13.4, 0, 0); await p.steps(15); await p.key('KeyF'); await p.steps(10); const M = await p.rooms('menu'); ok('אורי מציע שיעור ומבחן', M && M.options.some((o) => /שיעור/.test(o)) && M.options.some((o) => /מבחן מעשי/.test(o)), M && M.options.join(' · ')); await p.shot('school');
}));

// טייס בדיקה: לוחץ על מקשים אמיתיים לפי המצב, עד שהמבחן נגמר
async function pilot(p, kind, sec) {
  const down = new Set(), set = async (k, on) => { if (on && !down.has(k)) { down.add(k); await p.keyboard.down(k); } else if (!on && down.has(k)) { down.delete(k); await p.keyboard.up(k); } }; let last = null;
  for (let i = 0; i < sec * 10; i++) {
    const q = await p.evaluate(() => { const T = window.__TC3D; window.__ST(6); const A = T.api('air'), s = A.session(); if (!s) return { end: true }; if (s.phase !== 'fly') return { wait: s.phase }; const a = T.api('vehicles').air.state(s.vid); return a ? { s: s.steps[s.i], i: s.i, a, t: s.t } : { wait: 1 }; });
    if (q.end) break; if (q.wait) { for (const k of [...down]) await set(k, false); continue; } last = q; const { s, a } = q; if (!s) continue; const dx = (s.x ?? a.x) - a.x, dz = (s.z ?? a.z) - a.z, d = Math.hypot(dx, dz), v = a.kmh / 3.6; let want = Math.atan2(dx, -dz), ty = a.agl, sp = 0;
    if (kind === 'heli') { if (s.k === 'climb') { ty = s.alt + 3; want = a.heading; } else if (s.k === 'hover') { ty = (s.lo + s.hi) / 2; sp = d > 4 ? 4 : 0; } else if (s.k === 'ring') { ty = s.y - 3; sp = Math.min(26, 6 + d / 5); } else { ty = d > 5 ? 16 : -2; sp = d > 3 ? Math.min(20, d / 3.2) : 0; } }
    else { sp = 60; if (s.k === 'climb' || s.k === 'speed') { ty = 60; want = Math.PI / 2; if (a.kmh < 110) ty = 0; } else if (s.k === 'ring') ty = s.y - 3; else { const tz = s.z, tx = Math.max(a.x + 130, 900); want = Math.atan2(tx - a.x, -(tz - a.z)); ty = a.x < 900 ? 22 : -3; sp = a.x > 1000 || a.ground ? (a.ground ? 0 : 34) : 40; } }
    let e = want - a.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); const facing = Math.abs(e) < 0.7; await set('KeyD', e > 0.06); await set('KeyA', e < -0.06); const cur = a.agl + (a.alt - a.agl > 6 ? 0 : 0), target = s.k === 'ring' ? s.y - (a.alt - a.agl) : ty; void cur; await set('ShiftLeft', target - a.agl > 1.2); await set('Space', target - a.agl < -1.2 && !a.ground); if (kind === 'heli') { await set('KeyW', facing && v < sp - 1); await set('KeyS', v > sp + 1.5); } else { await set('KeyW', v < sp - 1); await set('KeyS', v > sp + 3); }
  }
  for (const k of [...down]) await set(k, false); return last;
}
for (const kind of ['heli', 'plane']) await jobs.push(part('exam_' + kind, async (p) => {
  const L = kind === 'heli' ? 'LIC-16' : 'LIC-14'; if (kind === 'heli') await p.air('grant', 'LIC-14'); await p.air('quizPassed', L); await p.tp(2318, 3458, 0); const m0 = await p.evaluate(() => window.__TC3D.api('economy').money()); const r = await p.air('start', 'exam', kind); ok('המבחן מתחיל', r.ok, r.reason || ''); const m1 = await p.evaluate(() => window.__TC3D.api('economy').money()); ok('האגרה נגבית', m0 - m1 === (kind === 'heli' ? 500 : 400), String(m0 - m1));
  await p.wait(() => { const s = window.__TC3D.api('air').session(); return s && s.phase === 'fly'; }, 8); await p.steps(20); await p.shot('exam_' + kind); const last = await pilot(p, kind, 330); ok('הרישיון התקבל', (await p.air('licenses'))[L], last ? `שלב ${last.i}, ${Math.round(last.t)} שנ', גובה ${last.a.agl}` : ''); await p.shot('exam_end_' + kind); await p.steps(60); ok('חוזרים ברגל ליד האולם', (await p.evaluate(() => window.__TC3D.api('player').mode())) === 'foot');
}));

await jobs.push(part('save', async (p) => {
  await p.evaluate(() => { const T = window.__TC3D; T.save('old'); }); await p.air('grant', 'LIC-14'); await p.air('buy', 'shachaf', { color: '#2F6B45' }); await p.steps(60); await p.evaluate(() => window.__TC3D.save('new')); await p.evaluate(() => { const T = window.__TC3D, k = Object.keys(localStorage).find((q) => /old/.test(q)); if (k) { const d = JSON.parse(localStorage.getItem(k)); const s = d.systems || (d.data && d.data.systems); if (s) { delete s.air; localStorage.setItem(k, JSON.stringify(d)); } } void T; });
  await p.evaluate(() => window.__TC3D.load('old')); await p.steps(60); ok('שמירה ישנה: בלי כלים ובלי רישיון', (await p.air('owned')).length === 0 && !(await p.air('licenses'))['LIC-14']); await p.evaluate(() => window.__TC3D.load('new')); await p.steps(60); const o = await p.air('owned'); ok('שמירה חדשה: הכלי, הצבע והרישיון חוזרים', o.length === 1 && o[0].color === '#2F6B45' && (await p.air('licenses'))['LIC-14']);
}));

await jobs.push(part('home', async (p) => {
  await p.evaluate(() => window.__TC3D.api('home').setLevels(7, 7)); await p.steps(60); await p.air('grant', 'LIC-14'); await p.air('grant', 'LIC-16'); const a = await p.air('buy', 'ruach', {}); await p.air('buy', 'keter', {}); const H = await p.evaluate(() => window.__TC3D.api('home').padInfo()); ok('יש מנחת בבית ברמה 7', H && Number.isFinite(H.x), JSON.stringify(H)); const big = await p.evaluate(() => { const A = window.__TC3D.api('air'); return A.bring(A.owned()[1].id, 'home'); }); ok('מסוק גדול לא נכנס', !big.ok, big.reason);
  await p.tp(H.x - 5.8, H.z, Math.PI / 2); await p.steps(40); ok('ההנחיה במנחת', /המנחת בבית/.test((await p.air('info')).prompt), (await p.air('info')).prompt); const r = await p.air('bring', a.id, 'home'); ok('המסוק מגיע הביתה', r.ok, r.reason || ''); await p.wait(() => window.__TC3D.api('air').owned()[0].vid, 6); const v = await p.evaluate((id) => window.__TC3D.api('vehicles').get(id), (await p.air('owned'))[0].vid); ok('ועומד על המנחת', v && Math.hypot(v.x - H.x, v.z - H.z) < 1 && Math.abs(v.y - H.y) < 1.2, v && `${v.x},${v.y},${v.z}`); await p.shot('home');
}));
await jobs.push(part('trial', async (p) => { // טיסת ניסיון מהכרטיס, בלי רישיון; הזמן נגמר באוויר, וחוזרים ברגל
  await p.rooms('enter', 'airhall', { force: true }); await p.wait(() => window.__TC3D.api('city').rooms().inside(), 15); const a = (await p.rooms('actions')).find((q) => q.id === 'see_keter'); await p.rooms('walkTo', a.x, a.z, 0, 0); await p.key('KeyF'); await p.steps(20); for (let i = 0; i < 4; i++) await p.key('ArrowDown'); ok('מגיעים לטיסת ניסיון', (await p.evaluate(PANEL)).on === 'trial'); await p.key('KeyF');
  const f = await p.wait(() => { const s = window.__TC3D.api('air').session(); return s && s.phase === 'fly' && window.__TC3D.api('player').vehicle() === s.vid; }, 10); ok('יוסף בכלי שבחר, בלי רישיון', f && (await p.air('session')).model === 'keter'); await p.hold('ShiftLeft', 6); const h = await p.evaluate(() => { const T = window.__TC3D; return T.api('vehicles').air.state(T.api('air').session().vid).agl; }); ok('טסים', h > 15, String(h)); await p.shot('trial');
  for (let i = 0; i < 40 && (await p.air('session')); i++) await p.steps(300); await p.steps(60); const q = await p.evaluate(() => { const T = window.__TC3D, P = T.api('player'), x = P.position(); return { m: P.mode(), z: x.z, y: x.y, c: P.controlEnabled(), n: T.api('air').owned().length }; }); ok('הזמן נגמר באוויר: ברגל, על הקרקע, ליד האולם, עם שליטה', q.m === 'foot' && Math.abs(q.z - 3456) < 6 && q.y < 4.5 && q.c && q.n === 0, JSON.stringify(q));
}));
await S.close(); finish(); process.exit(process.exitCode || 0);

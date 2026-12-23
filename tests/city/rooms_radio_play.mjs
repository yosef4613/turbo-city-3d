#!/usr/bin/env node
// "קול טורבו" בתוך המשחק: כניסה, עוגנים, כיסא האורח, הפקודות, כל הפעולות (כולל חידון, הקלטה ושידור), יציאה וכניסה חוזרת.
//   TC3D_DIST=<בנייה> node tests/city/rooms_radio_play.mjs [--shots <תיקייה>]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), i0 = process.argv.indexOf('--shots'), SHOTS = i0 > 0 ? process.argv[i0 + 1] : '';
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]|תצוגה|דף —/.test(m.text())) errs.push(m.text().slice(0, 300)); });
const shot = async (n) => { if (SHOTS) { await page.evaluate(() => { window.__TC3D.stepOnly(2); window.__TC3D.render(); }); await page.screenshot({ path: path.join(SHOTS, 'play_' + n + '.jpg'), type: 'jpeg', quality: 80 }); } };
await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
await page.evaluate(() => {
  const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { ev: [] });
  H.RM = RM; H.s = (n) => T.stepOnly(n); H.R = () => RM.R(); H.A = () => H.R().rad; H.tap = (a) => { T.input.tap(a); H.s(2); };
  H.go = (id) => { const a = RM.actions().find((q) => q.id === id); RM.walkTo(a.x, a.z, 0, 0); H.s(3); return RM.near(); };
  H.pick = (i) => { const m = RM.menu(); if (!m) return null; const b = [...document.querySelectorAll('.tcui .choice.on button')]; if (!b[i]) return null; b[i].click(); H.s(3); return m; };
  H.sheet = () => !!H.R()._sheet; H.close = () => { H.s(20); if (H.sheet()) H.tap('action'); H.s(4); return !H.sheet() && !H.R().locked; };
  H.M = () => H.R().people.get('mordechai');
});
const ev = (f, a) => page.evaluate(f, a);
const enter = () => ev(async () => { const H = window.__H; const r = await H.RM.enter('radio', { force: true }); if (!r) return { err: H.RM.err() }; H.R().ctx.on('rooms:action', (e) => { if (e.building === 'radio' && e.id) H.ev.push(e.id); }); H.s(30); return { r }; });
await ev(() => { window.__TC3D.api('missions').photosDone = () => ['photo_lighthouse', 'photo_market', 'zzz']; });
let r = await enter(); ok('צילומים שיוסף עשה למרדכי עולים לקיר באולפן', await ev(() => window.__H.A().st.save.photos.join()) === 'photo_lighthouse,photo_market'); ok('נכנסים', r.r, r.err || (await ev(() => window.__H.RM.stats().enterMs)) + ' ms'); await shot('enter');
r = await ev(() => { const H = window.__H, a = H.R().anchor('studio_window'); H.RM.walkTo(a.x, a.z, a.yaw, 0); H.s(5); return { a, room: H.RM.pos().room, all: ['radio_door', 'studio_window', 'studio_guest', 'mordechai_mic', 'tech_desk', 'record_booth', 'store_speakers'].every((k) => !!H.R().anchor(k)) }; }); ok('עוגן studio_window, וכל העוגנים קיימים', r.all && r.room === 'lobby', r.a);
r = await ev(() => { const H = window.__H; H.s(30); return { on: H.A().lamp.on, pose: H.A().pose, rx: H.R().props.hostPapers.rotation.x }; }); ok('בלי שידור: הנורה כבויה ומרדכי מסדר דפים', !r.on && r.pose === 'papers', r);
r = await ev(() => { const H = window.__H; const c = H.R().command('on_air', true); H.s(30); return { c, on: H.A().lamp.on, pose: H.A().pose, talk: H.M().anim.snapshot().talking }; }); ok('on_air: הנורה נדלקת ומרדכי מדבר', r.c && r.on && r.pose === 'talk' && r.talk, r);
r = await ev(() => { const H = window.__H; H.ev.length = 0; const n = H.go('guest'); H.RM.run('guest'); H.s(90); return { n, seated: H.RM.pos().seated, ev: H.ev.slice(), save: H.R().mem.state.guest }; }); ok('יושבים בכיסא האורח', r.seated && r.ev.includes('guest_sat') && r.save === 1, r);
r = await ev(() => { const H = window.__H; H.R().command('phones_blink', 3); H.s(120); return H.A().st.ext.phones; }); ok('phones_blink 3', r === 3, r); await shot('guest');
r = await ev(() => { const H = window.__H, R = H.R(); R.command('host_hidden', true); H.s(5); const a = H.M().hidden; R.command('host_hidden', false); R.command('speakers_hidden', 2); H.s(5); const b = R.props.spk_choir_1.scale.x, c = R.props.spk_choir_2.scale.x; R.command('speakers_hidden', 1); H.s(3); const d = [R.props.spk_choir_1.scale.x, R.props.spk_choir_2.scale.x]; return { a, back: !H.M().hidden, b, c, d }; }); ok('host_hidden ו-speakers_hidden', r.a && r.back && r.b < 0.01 && r.c < 0.01 && r.d[0] < 0.01 && r.d[1] === 1, r);
await ev(() => { const H = window.__H; H.R().command('on_air', null); window.__TC3D.input.hold('up'); H.s(20); window.__TC3D.input.clear(); H.s(150); });
// ---------- כל הפעולות ----------
r = await ev(() => { const H = window.__H, T = window.__TC3D, m0 = T.api('economy').money(); H.ev.length = 0; H.go('quiz'); H.RM.run('quiz'); let n = 0; while (H.RM.menu() && n++ < 14) { const Z = H.A().st.quiz; H.pick(Z && Z.phase === 'ask' ? Z.qs[Z.i].order.indexOf(0) : 0); } return { n, ev: H.ev.slice(), d: T.api('economy').money() - m0, plays: H.R().mem.state.plays }; }); ok('חידון: 5 שאלות ופרס', r.ev.includes('quiz_done') && r.d === 100 && r.plays === 1, r);
for (const [id, keys] of [['certs', ['left', 'right']], ['cards', []], ['photos', ['left']], ['schedule', []]]) { r = await ev(({ id, keys }) => { const H = window.__H; H.go(id); H.RM.run(id); H.s(20); const s = H.sheet(); for (const k of keys) H.tap(k); return { s, closed: H.close() }; }, { id, keys }); if (id === 'certs') await shot('certs'); ok('דף: ' + id, r.s && r.closed, r); }
r = await ev(() => { const H = window.__H; H.go('certs'); H.RM.run('certs'); H.s(5); const l = !!H.R().locked; H.RM.walkTo(0, -3, 0, 0); H.s(5); return { l, after: !!H.R().locked, s: H.sheet() }; }); ok('דף פתוח משתחרר כשיוסף מועבר', r.l && !r.after && !r.s, r);
for (const id of ['ask', 'old_radio', 'rope', 'speaker', 'cargo', 'reels']) { r = await ev((id) => { const H = window.__H; H.ev.length = 0; const n = H.go(id); H.tap('action'); H.s(180); return { n, cargo: H.R().props.cargoDoor.scale.y, cy: H.R().props.cargoDoor.position.y, reels: H.A().reels }; }, id); ok('פעולה: ' + id, r.n === id && (id !== 'cargo' || r.cy > 2) && (id !== 'reels' || r.reels === false), r); }
r = await ev(() => { const H = window.__H, T = window.__TC3D; H.ev.length = 0; H.go('mixer'); H.RM.run('mixer'); H.s(20); const V = H.A().mix.v, goal = [0.69, 0.65, 0.33, 0.55]; for (let i = 0; i < 4; i++) { let n = 0; while (Math.abs(H.A().mix.v[i] - goal[i]) > 0.06 && n++ < 15 && H.sheet()) H.tap(H.A().mix.v[i] < goal[i] ? 'up' : 'down'); if (i < 3) H.tap('left'); } H.s(10); return { ev: H.ev.slice(), s: H.sheet(), lock: !!H.R().locked, v: V }; }); ok('קונסולה: איזון מלא', r.ev.includes('mixer_done') && !r.s && !r.lock, r);
r = await ev(() => { const H = window.__H; H.ev.length = 0; H.go('ideas'); H.RM.run('ideas'); H.s(3); H.pick(0); return H.R().mem.state.ideas; }); ok('רעיון על הלוח', r.length === 1, r);
r = await ev(() => { const H = window.__H; H.ev.length = 0; H.go('listen'); H.RM.run('listen'); H.s(3); H.pick(0); H.s(30); return { ev: H.ev.slice(), seated: H.RM.pos().seated }; }); ok('האזנה להקלטה', r.ev.includes('listened') && r.seated, r);
r = await ev(() => { const H = window.__H; window.__TC3D.api('audio').stopVoice(); H.s(200); H.go('sort'); H.RM.run('sort'); H.ev.length = 0; let n = 0; const bins = ['songs', 'pods', 'news'], binOf = (id) => (+id.slice(1) <= 4 ? 0 : +id.slice(1) <= 7 ? 1 : 2); while (n++ < 12 && !H.ev.includes('sort_done')) { H.pick(binOf(H.A().sort.list[H.A().sort.i])); H.s(40); } void bins; return { ev: H.ev.slice(), miss: H.A().sort.miss }; }); ok('מיון תקליטים', r.ev.includes('sort_done') && r.miss === 0, r);
r = await ev(() => { const H = window.__H; H.s(100); H.go('station'); H.RM.run('station'); H.s(3); const m = H.pick(0); return { m: m && m.options.length, st: window.__TC3D.api('audio').station() }; }); ok('בורר התחנות', r.m > 2, r);
r = await ev(() => { const H = window.__H; H.s(60); H.go('record'); H.RM.run('record'); H.s(3); H.pick(0); H.pick(0); const lock = !!H.R().locked, ph0 = H.A().st.rec.phase; H.s(200); return { lock, ph0, ph: H.A().st.rec.phase }; }); ok('הקלטה: בוחרים למי ומה, ומקליטים', r.lock && r.ph0 === 'prep' && r.ph !== 'prep', r); await shot('record');
r = await ev(() => { const H = window.__H; H.s(60 * 16); const ph = H.A().st.rec.phase, m = H.RM.menu(); H.pick(0); return { ph, m: m && m.options, q: H.R().mem.state.queue.length, lock: !!H.R().locked }; }); ok('אישור: הברכה בתור, והשליטה חזרה', r.q === 1 && !r.lock, r);
// ---------- הרדיו של החדר ו-audio.onAir (מדומים) ----------
r = await ev(async () => {
  const H = window.__H, T = window.__TC3D, au = T.api('audio'), log = []; H.RM.exit('main'); T.step(5);
  let air = true; au.roomRadio = (v) => log.push(v); au.onAir = () => air;
  await H.RM.enter('radio', { force: true }); H.s(30); const a = H.A().lamp.on, p = H.A().pose; air = false; H.s(200); const b = H.A().lamp.on; air = true; H.s(20); const c = H.A().lamp.on;
  au.setStation('off'); air = false; H.s(200); const tune = H.A().tune; au.setStation('kol_turbo'); H.s(5);
  const n0 = log.length; H.R().ctx.emit('core:loaded', { slot: 'x' }); const afterLoad = log.slice(n0); H.s(5);
  const P = T.api('player'), home = P.position(); P.teleport(home.x + 300, home.z, 0); H.s(5); const jumped = log[log.length - 1]; P.teleport(home.x, home.z, 0); H.s(5);
  H.RM.exit('main'); T.step(5); const end = log[log.length - 1]; delete au.roomRadio; delete au.onAir; await H.RM.enter('radio', { force: true }); H.s(10);
  return { first: log[0], a, p, b, c, tune, afterLoad, jumped, end };
}); ok('audio.onAir מוביל את הנורה; roomRadio(false) ביציאה, בטעינה ובקפיצה', r.first === true && r.a && r.p === 'talk' && !r.b && r.c && r.tune && r.afterLoad[0] === false && r.jumped === false && r.end === false, r);
await ev(() => window.__H.s(30));
// ---------- יציאה: הכול מתאפס; הברכה משודרת גם מבחוץ ----------
r = await ev(async () => { const H = window.__H, T = window.__TC3D; H.R().command('on_air', true); H.R().command('phones_blink', 4); H.R().command('speakers_hidden', 2); H.s(3); H.RM.exit('main'); T.step(5); window.__heard = []; T.api('city').rooms(); return { inside: H.RM.inside() }; }); ok('יוצאים', !r.inside);
r = await ev(async () => { const T = window.__TC3D, H = window.__H; T.stepOnly(60 * 50); await new Promise((res) => setTimeout(res, 5000)); const m = H.RM.mem('radio').state; return { q: m.queue.length, sent: m.nSent }; }); ok('הברכה שודרה כשיוסף בחוץ', r.q === 0 && r.sent === 1, r);
r = await enter(); ok('נכנסים שוב', r.r, r.err || '');
r = await ev(() => { const H = window.__H, A = H.A(); H.s(30); return { ext: A.st.ext, rec: A.st.rec.phase, sh: A.speakersHidden, s1: H.R().props.spk_choir_1.scale.x, lamp: A.lamp.on, save: { g: A.st.save.guest, plays: A.st.save.plays, sent: A.st.save.nSent, ideas: A.st.save.ideas.length } }; }); ok('אחרי כניסה חוזרת: הפקודות מאופסות והשמירה נשארה', r.ext.onAir === null && r.ext.phones === 0 && !r.ext.hostHidden && r.sh === 0 && r.s1 === 1 && !r.lamp && r.save.g === 1 && r.save.plays === 1 && r.save.sent === 1 && r.save.ideas === 1, r);
ok('בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | '));
await browser.close(); server.close && server.close(); console.log(fails ? `נכשלו ${fails}` : 'הכול עבר'); process.exit(fails ? 1 : 0);

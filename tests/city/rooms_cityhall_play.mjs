#!/usr/bin/env node
// העירייה בתוך המשחק: הליכה במקשים מהדלת עד שולחן החתימה וחזרה, כל פעולה, תפריטים, משימה 26, שמירה.
//   TC3D_DIST=<בנייה> node tests/city/rooms_cityhall_play.mjs [--shots <תיקייה>]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), i0 = process.argv.indexOf('--shots'), SHOTS = i0 > 0 ? process.argv[i0 + 1] : '';
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]|העירייה|דף —/.test(m.text())) errs.push(m.text().slice(0, 300)); });
const shot = async (n) => { if (SHOTS) { await page.evaluate(() => { const T = window.__TC3D; T.step(2); T.render(); }); await page.screenshot({ path: path.join(SHOTS, 'play_' + n + '.jpg'), type: 'jpeg', quality: 80 }); } };
await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
await page.evaluate(() => {
  const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { RM, ev: [] });
  H.s = (n) => T.stepOnly(n); H.R = () => RM.R(); H.C = () => RM.R().city;
  H.tap = (a) => { T.input.tap(a); H.s(2); }; H.close = () => { H.s(20); if (H.R()._sheet) H.tap('action'); H.s(4); return !H.R()._sheet; };
  H.go = (id) => { const a = RM.actions().find((q) => q.id === id); if (!a) return null; RM.walkTo(a.x, a.z, 0, a.storey); H.s(3); return RM.near(); };
  H.act = (id) => { const n = H.go(id); H.tap('action'); return n; };
  H.pick = (i) => { const b = document.querySelectorAll('.tcui .choice.on button'); if (!b[i]) return false; b[i].click(); H.s(4); return true; };
  H.shut = () => { if (RM.menu()) { T.api('ui').closeChoice(); H.s(4); } }; // יציאה — E, כבר לא כפתור בלוח הצד
  // הליכה אמיתית במקשים דרך נקודות
  H.walk = (pts) => { for (const [x, z] of pts) { let n = 0; for (;;) { const p = RM.pos(); if (Math.hypot(p.x - x, p.z - z) < 0.3) break; if (n++ > 700) { T.input.clear(); return [+p.x.toFixed(1), +p.z.toFixed(1), +p.y.toFixed(1), 'נתקע']; } RM.face(Math.atan2(x - p.x, -(z - p.z))); T.input.hold('up'); H.s(1); } } T.input.clear(); H.s(3); return null; };
});
const ev = (f, a) => page.evaluate(f, a);
ok('נכנסים', await ev(() => window.__H.RM.enter('cityhall', { force: true })), (await ev(() => window.__H.RM.stats().enterMs)) + ' ms');
await ev(() => { const H = window.__H, R = H.R(); R.ctx.on('deed_placed', (e) => H.ev.push('deed_placed:' + (e && e.id))); H.s(120); });
ok('דגם העיר נבנה ברקע', await ev(() => !!window.__H.C().mini && window.__H.R().props.cityModel.geometry.attributes.position.count > 5000));
let r = await ev(() => { const H = window.__H; const a = H.walk([[0, -8.4], [0, -13], [0, -18], [0, -23.6]]), up = H.RM.pos(); return { a, up }; });
ok('מהדלת במדרגות אל אולם המועצה', !r.a && r.up.storey === 1 && r.up.room === 'council' && Math.abs(r.up.y - 4.2) < 0.01, r); await shot('council');
r = await ev(() => { const H = window.__H; const a = H.walk([[0, -33.4]]); return { a, p: H.RM.pos(), near: H.RM.near() }; }); ok('אל שולחן החתימה', !r.a && r.near === 'sign_table', r); await shot('table');
r = await ev(() => { const H = window.__H; H.tap('action'); const s = !!H.R()._sheet; return { s, c: H.close(), lock: !!H.R().locked }; }); ok('מסתכלים על השולחן ונסגר ב-F', r.s && r.c && !r.lock, r);
r = await ev(() => { const H = window.__H; const a = H.walk([[0, -23.6], [0, -18], [0, -13], [0, -8.4], [0, -1.6]]); return { a, p: H.RM.pos() }; }); ok('וחזרה אל הדלת', !r.a && r.p.storey === 0 && r.p.y === 0, r);
r = await ev(() => { const H = window.__H; const n = H.act('info'), m = H.RM.menu(); H.pick(0); return { n, m: m && m.options.length }; }); ok('מודיעין: תפריט ותשובה', r.n === 'info' && r.m >= 4, r);
r = await ev(() => { const H = window.__H; const n = H.act('guestbook'), s = !!H.R()._sheet; H.close(); return { n, s, g: H.C().st.save.guest }; }); ok('ספר האורחים', r.n === 'guestbook' && r.s && r.g, r);
for (let i = 0; i < 4; i++) {
  r = await ev((i) => { const H = window.__H; H.go('ticket'); H.tap('action'); const m = H.RM.menu(); H.pick(i); H.close(); const k = H.C().st.ticket; if (!k) return { m }; const early = H.C().st.ticket.n; k.t0 -= k.wait + 1; H.s(5); const near = H.act('counter_' + k.counter); if (H.RM.menu()) H.pick(0); H.s(160); const sheet = !!H.R()._sheet; H.close(); return { near, early, sheet, left: !!H.C().st.ticket, served: Object.keys(H.C().st.save.served).length }; }, i);
  ok('דלפק ' + (i + 1) + ': מספר, המתנה ושירות', r.near === 'counter_' + (i + 1) && !r.left && r.served === i + 1, r);
}
await ev(() => { window.__H.go('counter_2'); }); await shot('services');
r = await ev(() => { const H = window.__H; const n = H.act('city_model'), y0 = H.R().props.cityModel.rotation.y; H.pick(0); H.s(90); const y1 = H.R().props.cityModel.rotation.y; H.pick(2); const mk = H.C().st.save.marked; H.shut(); return { n, y0, y1, mk }; }); ok('הדגם מסתובב ומקום מסומן ב-GPS', r.n === 'city_model' && Math.abs(r.y1 - r.y0) > 0.05 && !!r.mk, r); await shot('mini');
r = await ev(() => { const H = window.__H; const o = []; for (const id of ['history_ship', 'history_street', 'history_market', 'history_bridge', 'history_light', 'vote_board', 'speech', 'events']) { const n = H.act(id); o.push(n === id && !!H.R()._sheet && H.close()); } return o; }); ok('לוחות, לוח ההצבעות, הנאום והאירועים', r.every(Boolean), r);
r = await ev(() => { const H = window.__H; const n = H.act('council'); H.pick(0); H.pick(0); H.s(520); return { n, v: Object.keys(H.C().st.save.votes).length }; }); ok('הצעה למועצה והצבעה', r.n === 'council' && r.v === 1, r);
r = await ev(() => { const H = window.__H; const n = H.act('ask_mayor'); H.pick(0); let k = 0; while (H.RM.menu() && k++ < 8) H.pick(0); return { n, k, a: H.C().st.save.asked.length }; }); ok('שאלה לראש העיר בכמה חלקים', r.n === 'ask_mayor' && r.k >= 2 && r.a === 1, r); await shot('office');
r = await ev(() => { const H = window.__H; H.go('speech'); H.tap('action'); H.R().walker.place(0, -3, 0, 0); H.s(5); return { s: !!H.R()._sheet, l: !!H.R().locked }; }); ok('דף פתוח משתחרר כשיוסף הועבר', !r.s && !r.l, r);
r = await ev(() => { const H = window.__H; const a = H.act('gallery_view'), cut = !!H.R(); H.s(330); const b = H.act('gallery_rest'), sat = H.RM.pos().seated; const T = window.__TC3D; T.input.hold('up'); H.s(20); T.input.clear(); const up = !H.RM.pos().seated; const c = H.act('coffee'); H.s(150); return { a, cut, b, sat, up, c }; }); ok('היציע (השקפה, ישיבה) ופינת הקפה', r.a === 'gallery_view' && r.b === 'gallery_rest' && r.sat && r.up && r.c === 'coffee', r);
// ---------- משימה 26 ----------
r = await ev(() => { const H = window.__H, R = H.R(), a = R.anchor('council_door'); H.ev.length = 0; R.command('staff_hidden', false); R.command('mayor_hidden', true); R.command('signing', 'ready'); R.walker.place(a.x, a.z, a.yaw, a.storey); H.s(5); const t = R.anchor('council_table'), T = window.__TC3D; let n = 0; T.input.hold('boost'); while (Math.hypot(R.st.x - t.x, R.st.z - t.z) > 0.3 && n++ < 600) { H.RM.face(Math.atan2(t.x - R.st.x, -(t.z - R.st.z))); T.input.hold('up'); H.s(1); } T.input.clear(); H.s(3); R.command('deed_placed', true); H.s(5); const P = R.props.pen.position; R.command('signing', 'pen_up'); H.s(3); const y = P.y; return { n, ev: H.ev.slice(), y, anchors: ['council_mayor', 'council_gideon', 'council_alon', 'council_yosef', 'council_seats'].every((k) => !!R.anchor(k)), mayor: R.people.get('mayor')?.hidden, deed: R.plan.storeys[1].screens.find((s) => s.item === 'deed_on_table').room }; });
ok('משימה 26: מהדלת בריצה אל השולחן, השטר מונח, האירוע מגיע', r.n < 600 && r.ev.includes('deed_placed:deed_placed') && r.anchors && r.mayor && r.y > 1 && r.deed === 'council', r); await shot('m26');
await ev(() => { window.__H.R().command('signing', 'cancelled'); window.__H.s(5); }); await shot('torn');
r = await ev(async () => { const H = window.__H; H.RM.exit('main'); window.__TC3D.step(5); const out = H.RM.inside(); const e = await H.RM.enter('cityhall', { force: true }); H.s(120); const s = H.C().st; return { out, e, g: s.save.guest, v: Object.keys(s.save.votes).length, ext: s.ext }; });
ok('יוצאים ונכנסים: הספר וההצבעה זכורים, הפקודות התאפסו', !r.out && r.e && r.g && r.v === 1 && r.ext.signing === null && !r.ext.deed, r);
ok('בלי שגיאות', !errs.length, errs.slice(0, 4).join(' | '));
await browser.close(); server.close && server.close(); console.log(fails ? `נכשלו ${fails}` : 'הכול עבר'); process.exit(fails ? 1 : 0);

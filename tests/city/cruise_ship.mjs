#!/usr/bin/env node
// "כוכב הים" מבפנים (r7-cruise). בלי קפיצות: יוסף הולך במקשים.
//   ‎--part=walk — עולים בכבש ובגשרון, נכנסים בדלת בלי כפתור, הולכים אל כל חדר בכל קומה (שני גרמי המדרגות המעוגלים, שתי המדרגות הישרות, המעלית), יורדים; 4 פעמים ברצף
//   ‎--part=sail — כרטיס, יציאה, ההגה מסובב את האונייה, המשקפת, הדלת נעולה בים, חזרה מהירה, ירידה; ומי שנשאר בלי כרטיס יוצא וחוזר לבד
//   ‎--part=safe — העברה למקום אחר ושמירה באמצע ההפלגה: יוסף על היבשה ולא נתקע; הפנים לא נבנה בנסיעה ולא רחוק מהרציף; האונייה ברשימה שבמפה
//   ‎--part=play — כל הפעולות, המזוודה האבודה, הקניות; ואין אזהרות
// שימוש: TC3D_DIST=<בנייה> node tests/city/cruise_ship.mjs [--part=…]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7), on = (p) => !PART || PART === p;
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
async function open() {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(400000);
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' && !/404/.test(t)) || (m.type() === 'warning' && /חדרים|\[rooms\]|מסוף|אוניות/.test(t))) errs.push(t.slice(0, 200)); });
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), R = () => A('city').rooms(), P = A('player'), I = T.input, H = (window.__H = {});
    A('traffic').setDensity(0); if (A('police')?.setEnabled) A('police').setEnabled(false); if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
    H.ship = () => A('traffic').fleet().find((s) => s.kind === 'cruise'); H.until = (f, max = 400) => { let n = 0; while (!f() && n < max) { T.stepOnly(30); n++; } return n < max; }; H.flap = () => A('city').cruise().info().down; H.wait = (ms) => new Promise((r) => setTimeout(r, ms));
    H.settle = async () => { for (let i = 0; i < 400 && R().state() === 'entering'; i++) await H.wait(20); return R().state(); };
    // עולים: מרגלי הכבש, במקשים, עד שהדלת מכניסה
    H.board = async (o = {}) => {
      if (!H.until(H.flap)) return { why: 'הגשרון לא ירד' }; if (o.keepTime !== true) H.ship().t = 40;
      if (!o.here) P.teleport(903, 2217.6, 0, 1.8); let top = -9; for (const [x, z] of [[903, 2210], [903, 2201.9], [899, 2201.9]]) for (let n = 0; n < 160 && R().state() === 'out'; n++) { const p = P.position(); if (Math.hypot(p.x - x, p.z - z) < 0.5) break; const a = Math.atan2(x - p.x, -(z - p.z)); if (n === 0) P.teleport(p.x, p.z, a, p.y); I.hold('up'); T.stepOnly(4); top = Math.max(top, P.position().y); }
      I.clear(); const st = await H.settle(); return { st, b: R().building(), room: st === 'in' ? R().room() : null, top: +top.toFixed(2), err: R().err() };
    };
    // הולכים בפנים אל נקודה, לפי מסלול הניווט, במקשים
    H.go = (x, z, near = 0.45) => { const pth = R().path(x, z); if (!pth) return { ok: false, why: 'אין מסלול', from: R().pos() }; for (const [px, pz] of pth.slice(1)) { let last = 1e9, stuck = 0; for (;;) { const p = R().pos(); if (!p) return { ok: false, why: 'יצא', st: R().state() }; const d = Math.hypot(p.x - px, p.z - pz); if (d < near) break; if (d > last - 0.004) { if (++stuck > 40) { I.clear(); return { ok: false, why: 'נתקע', at: [+p.x.toFixed(2), +p.z.toFixed(2), p.room], to: [px, pz] }; } } else stuck = 0; last = d; R().face(Math.atan2(px - p.x, -(pz - p.z))); I.hold('up'); I.hold('boost'); T.stepOnly(2); } } I.clear(); return { ok: true, room: R().room() }; };
    H.line = (pts, near = 0.3) => { for (const [x, z] of pts) { let n = 0; for (;;) { const p = R().pos(); if (!p || Math.hypot(p.x - x, p.z - z) < near) break; if (++n > 260) { I.clear(); return { ok: false, at: p, to: [x, z] }; } R().face(Math.atan2(x - p.x, -(z - p.z))); I.hold('up'); T.stepOnly(3); } } I.clear(); const p = R().pos(); return { ok: true, y: p && +p.y.toFixed(2), room: p && p.room, storey: p && p.storey }; };
    H.lift = async (re) => { const n = R().actions().find((a) => /^lift-/.test(a.id) && a.room === R().room()); if (!n) return 'אין מעלית כאן'; const g = H.go(n.x, n.z, 0.7); if (!g.ok) return g; R().run(n.id); const l = R().choose(re); if (A('ui').closeChoice) { const m = R().menu(); void m; } T.stepOnly(70); return { l, si: R().pos().storey, room: R().room() }; };
    H.out = () => { const g = H.go(9.8, 23.9); if (!g.ok) return g; H.until(H.flap); let n = 0; while (R().state() === 'in' && n++ < 120) { R().face(Math.PI / 2); I.hold('up'); T.stepOnly(4); } I.clear(); T.stepOnly(20); const p = P.position(); return { st: R().state(), x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1) }; };
    H.free = (r, si) => { const W = R().R().walker, N = R().R().nav, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; let b = null, bd = 1e9; for (let x = r.x0 + 0.5; x < r.x1 - 0.4; x += 0.4) for (let z = r.z0 + 0.5; z < r.z1 - 0.4; z += 0.4) { const q = W.roomAt(x, z, si); if (!q || q.id !== r.id || ![[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => N.free(si, x + a, z + b))) continue; /* רחוק מרהיטים: משם מתחיל המסלול הבא */ const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; b = [x, z]; } } return b; };
  });
  return page;
}
const SKIP = new Set(['bow', 'sides']); // מה שרק רואים
try {
  if (on('walk')) {
    const page = await open(), b = await page.evaluate(() => window.__H.board()); ok('עולים מהרציף בהליכה, בכבש ובדלת שבדופן, בלי כפתור', b.st === 'in' && b.b === 'cruise' && b.room === 'lobby' && b.top > 4.2, b);
    const v = await page.evaluate(() => { const T = window.__TC3D; T.render(); return { live: T.api('render').interiorLive(), calls: T.api('render').renderer().info.render.calls }; }); ok('החלונות מציירים את העיר עצמה', v.live && v.calls < 140, v);
    const tour = (si) => page.evaluate(({ si, skip }) => { const H = window.__H, R = window.__TC3D.api('city').rooms(), S = R.plan()[si], o = []; for (const r of S.rooms) { if (skip.includes(r.id)) continue; const f = H.free(r, si); if (!f) { o.push([r.id, 'אין מקום פנוי']); continue; } const g = H.go(f[0], f[1]); o.push([r.id, g.ok && R.room() === r.id ? 'ok' : JSON.stringify(g)]); } return o; }, { si, skip: [...SKIP] });
    const rep = (n, L) => ok(n, L.every((q) => q[1] === 'ok'), L.map((q) => q[0] + (q[1] === 'ok' ? '' : ':' + q[1])).join(' · '));
    rep('הולכים אל כל חדר בקומת הלובי', await tour(0));
    const arc = (a, b) => Array.from({ length: 13 }, (_, i) => { const t = ((a + ((b - a) * i) / 12) * Math.PI) / 180; return [Math.sin(t) * 5.1, 23.9 - Math.cos(t) * 5.1]; });
    const up = await page.evaluate((A) => { window.__H.go(6.8, 23.9); return window.__H.line([[6, 20.6], ...A, [-5.3, 23.9], [-9, 23.9]]); }, arc(52, -66)); ok('עולים במדרגות המעוגלות', up.ok && up.y === 4.2 && up.room === 'gallery', up);
    rep('הולכים אל כל חדר בטיילת', await tour(1));
    const s2 = await page.evaluate(() => { const H = window.__H; H.go(5.9, -2.6); return H.line([[7.5, -2.6], [7.5, -10.9], [7.5, -12.3]]); }); ok('מדרגות מהטיילת לתאים', s2.ok && s2.y === 8.8 && s2.room === 'cabhall', s2);
    rep('הולכים אל כל חדר בקומת התאים, כולל המרפסת', await tour(2));
    const l3 = await page.evaluate(async () => { const H = window.__H; const f = H.free(window.__TC3D.api('city').rooms().plan()[2].rooms[0], 2); H.go(f[0], f[1]); return H.lift(/גשר/); }); ok('מעלית אל הגשר', l3.si === 3 && l3.room === 'bhall', l3); rep('הולכים בגשר הפיקוד ובחדר המפות', await tour(3));
    const s3 = await page.evaluate(() => { const H = window.__H; H.go(1.9, -24.9); return H.line([[3.3, -24.8], [3.3, -18.6], [3.3, -17.4], [1.4, -16.6]]); }); ok('מדרגות מהגשר לסיפון העליון', s3.ok && s3.y === 21.1 && s3.room === 'house', s3); rep('הולכים אל הסיפון העליון', await tour(4));
    const edge = await page.evaluate(() => { const H = window.__H, T = window.__TC3D, R = T.api('city').rooms(), o = []; for (const [x, z, yaw] of [[9.9, 2, Math.PI / 2], [-9.9, 2, -Math.PI / 2], [8, 29.6, Math.PI]]) { const g = H.go(x, z); R.face(yaw); for (let i = 0; i < 40; i++) { T.input.hold('up'); T.input.hold('boost'); T.stepOnly(4); } T.input.clear(); const p = R.pos(); o.push([+p.x.toFixed(1), +p.z.toFixed(1), +p.y.toFixed(1), g.ok ? 1 : JSON.stringify(g)]); } return o; }); ok('המעקה עוצר בכל צד: לא נופלים למים', edge.every(([x, z, y, g]) => g === 1 && Math.abs(x) < 11.3 && z < 31 && y === 21.1), edge);
    const l0 = await page.evaluate(async () => { const H = window.__H; H.go(-1.5, -17.5); return H.lift(/הלובי/); }); ok('מעלית אל הלובי', l0.si === 0, l0);
    const down = await page.evaluate((A) => { const H = window.__H; return H.lift(/הטיילת/).then(() => { H.go(-9, 23.9); return H.line([[-5.3, 23.9], ...A, [7.2, 27.4]]); }); }, arc(246, 128)); ok('יורדים בגרם השני', down.ok && down.y === 0, down);
    const out = await page.evaluate(() => window.__H.out()); ok('יורדים בהליכה, ועומדים על משטח הכבש', out.st === 'out' && out.y > 4.2 && Math.abs(out.x - 903) < 1.2, out);
    const rep4 = await page.evaluate(async () => { const H = window.__H, o = []; for (let i = 0; i < 3; i++) { const a = await H.board({ here: false }); const b = H.out(); o.push([a.st, b.st, b.y]); } return o; }); ok('עוד 3 עליות וירידות ברצף, בלי להיתקע', rep4.every((q) => q[0] === 'in' && q[1] === 'out' && q[2] > 4.2), rep4);
    await page.close();
  }
  if (on('sail')) {
    const page = await open(); const b = await page.evaluate(() => { window.__TC3D.api('economy').add(1000, 'test'); return window.__H.board(); }); ok('עלינו', b.st === 'in', b);
    const buy = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), H = window.__H, m0 = T.api('economy').money ? T.api('economy').money() : null; H.go(-7.5, 23.9, 0.5); const near = R.near(); R.run('desk'); const l = R.choose(/כרטיס להפלגה/); const s = H.ship(); return { near, l, ticket: R.mem('cruise').ticket, left: Math.round(s.phases[1].t - s.t), m0 }; }); ok('קונים כרטיס בקבלה, ומפליגים בעוד פחות מחצי דקה', buy.near === 'desk' && buy.ticket === true && buy.left <= 24, buy);
    const go = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), H = window.__H, s = H.ship(), okk = H.until(() => s.phases[s.ph].tour, 500); T.stepOnly(60); return { okk, st: R.state(), up: T.api('city').cruise().info().amt, hid: s.obj.visible, p: T.api('player').position() }; }); ok('מפליגים: הגשרון למעלה, יוסף בפנים, והשחקן "האמיתי" על הרציף', go.okk && go.st === 'in' && go.up < 0.05 && go.hid === false && Math.abs(go.p.x - 903) < 1.5 && go.p.y > 4, go);
    const door = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), H = window.__H; H.go(9.8, 23.9); for (let i = 0; i < 60; i++) { R.face(Math.PI / 2); T.input.hold('up'); T.stepOnly(4); } T.input.clear(); return { st: R.state(), x: R.pos() && +R.pos().x.toFixed(2) }; }); ok('בים הדלת נעולה: אי אפשר ליפול למים', door.st === 'in' && door.x < 11.4, door);
    const helm = await page.evaluate(async () => {
      const T = window.__TC3D, R = T.api('city').rooms(), H = window.__H, s = H.ship(), early = (R.walkTo(0, -29.6, 0, 3), R.run('wheel'), R.R().locked); H.until(() => s.s > s.phases[4].wheel[0] + 30, 500); R.run('wheel'); const locked = R.R().locked, h0 = s.h; T.input.hold('right'); for (let i = 0; i < 12; i++) T.stepOnly(60); const right = s.off; T.input.release('right'); T.input.hold('left'); for (let i = 0; i < 22; i++) T.stepOnly(60); const left = s.off; T.input.clear(); T.stepOnly(4); T.input.tap('action'); T.stepOnly(12); const free = !R.R().locked; const w = R.R().pose(); return { early, locked, right: +right.toFixed(1), left: +left.toFixed(1), h0: +h0.toFixed(2), free, moved: Math.round(Math.hypot(w.x - 886.9, w.z - 2178)), frame: +Math.hypot(w.x - s.x, w.z - s.z).toFixed(1) };
    }); ok('ההגה: רק מחוץ לרציף, ימינה ושמאלה, ו-F מחזיר לרב החובל', !helm.early && helm.locked && helm.right > 5 && helm.left < helm.right - 8 && helm.free && helm.moved > 150, helm);
    const sc = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(); R.walkTo(9.9, 9, Math.PI / 2, 4); T.stepOnly(4); R.run('deck-scope1'); T.stepOnly(10); T.render(); const f = T.api('render').camera().fov; T.input.hold('left'); T.stepOnly(40); T.input.clear(); T.input.tap('action'); T.stepOnly(30); T.render(); return { f, after: T.api('render').camera().fov, room: R.room() }; }); ok('משקפת: מתקרבת, ו-F מסיים', sc.f < 20 && sc.after > 50, sc);
    const back = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), H = window.__H, s = H.ship(); R.walkTo(9.6, 23.9, Math.PI / 2, 0); T.stepOnly(4); R.run('door-sea'); T.stepOnly(60); const home = H.until(() => s.ph === 1, 200); return { home, trips: R.mem('cruise').trips, ticket: R.mem('cruise').ticket, x: s.x, z: s.z, st: R.state() }; }); ok('"לחזור לרציף עכשיו" קושר את האונייה תוך רגעים', back.home && back.st === 'in' && back.trips === 1 && !back.ticket && Math.abs(back.x - 886.9) < 0.1, back);
    const off = await page.evaluate(() => window.__H.out()); ok('ויורדים בהליכה לכבש', off.st === 'out' && off.y > 4.2, off);
    // בלי כרטיס: נשארים, והיא יוצאת וחוזרת לבד
    const stay = await page.evaluate(async () => { const H = window.__H, T = window.__TC3D, R = T.api('city').rooms(), a = await H.board(); const s = H.ship(); s.t = s.phases[1].t - 20; const out = H.until(() => s.phases[s.ph].tour, 900); let far = 0, bad = 0; for (let i = 0; i < 700 && s.phases[s.ph].tour; i++) { T.stepOnly(60); far = Math.max(far, Math.hypot(s.x - 900, s.z - 2178)); if (R.state() !== 'in') bad++; } return { a: a.st, out, far: Math.round(far), ph: s.ph, bad, st: R.state(), fare: R.mem('cruise').ticket }; }); ok('מי שנשאר בלי כרטיס: סיבוב מלא וחזרה, בלי להיזרק החוצה', stay.a === 'in' && stay.out && stay.far > 500 && stay.ph === 1 && stay.bad === 0 && stay.st === 'in', stay);
    const off2 = await page.evaluate(() => window.__H.out()); ok('ויורדים שוב', off2.st === 'out' && off2.y > 4.2, off2);
    await page.close();
  }
  if (on('safe')) {
    { // מתי הפנים נבנה ברקע (בלי דפדפן): רק ברגל, על הרציף, וכשהאונייה קשורה או ממש חוזרת
      const { PORT } = await import('../../src/shared/portstate.js'), place = (await import('../../src/systems/city/rooms/cruise.place.js')).default(), dock = { kind: 'dock', t: 300 }, sea = { kind: 'away', t: 180 }, sh = { kind: 'cruise', ph: 1, t: 40, s: 0, phases: [{ kind: 'move', path: { L: 3000 }, v: 7.5 }, dock, { kind: 'move', path: { L: 3000 }, v: 7.5 }, sea] }; PORT.fleet = [sh];
      const q = (x, z, foot = true) => place.near({ x, z, foot }), a = [q(903, 2210), q(905, 2100), q(903, 2210, false), q(960, 2205), q(903, 2300)]; sh.ph = 3; sh.t = 10; a.push(q(903, 2210)); PORT.fleet = null;
      ok('הפנים נבנה מראש רק ברגל, על הרציף, וכשהאונייה שם (לא בנהיגה, לא מהכביש, לא כשהיא בים)', JSON.stringify(a) === '[true,true,false,false,false,false]', a);
    }
    const page = await open();
    await page.evaluate(() => { window.__TC3D.api('ui').openMap(); window.__TC3D.stepOnly(4); });
    const list = await page.evaluate(() => window.__TC3D.api('ui').places().filter((p) => p.ref === 'cruise').map((p) => ({ name: p.name, x: p.x, z: p.z, cat: p.cat }))); ok('האונייה ברשימת המקומות של המפה, בתחתית הכבש', list.length === 1 && Math.abs(list[0].x - 903) < 0.1 && list[0].z > 2216, list);
    await page.evaluate(() => { const T = window.__TC3D; if (T.api('ui').closeMap) T.api('ui').closeMap(); else T.input.tap('map'); T.stepOnly(10); });
    const far = await page.evaluate(async () => { const T = window.__TC3D, H = window.__H, s = H.ship(), P = T.api('player'), o = {}; await H.board(); s.t = s.phases[1].t - 1; H.until(() => s.phases[s.ph].tour, 900); s.s = 700; T.stepOnly(120); o.at = Math.round(s.x); P.teleport(1200, 1700, 0); T.stepOnly(60); const p = P.position(); o.st = T.api('city').rooms().state(); o.p = [Math.round(p.x), Math.round(p.z)]; T.render(); o.vis = !s.ghost; o.tour = s.tour; o.live = T.api('render').interiorLive(); T.input.hold('up'); T.stepOnly(60); T.input.clear(); const q = P.position(); o.walk = +Math.hypot(q.x - p.x, q.z - p.z).toFixed(1); return o; }); ok('הועבר למקום אחר באמצע ההפלגה: יוסף ביבשה, הולך, והאונייה נראית', far.st === 'out' && Math.abs(far.p[0] - 1200) < 8 && far.vis === true && far.live === false && far.walk > 1 && far.tour === false, far);
    const ret = await page.evaluate(() => { const H = window.__H, s = H.ship(); return { ok: H.until(() => s.ph === 1, 1500), x: s.x }; }); ok('והאונייה חוזרת לרציף בלעדיו', ret.ok && Math.abs(ret.x - 886.9) < 0.1, ret);
    await page.close();
  }
  if (on('play')) {
    const page = await open(); await page.evaluate(() => { window.__TC3D.api('economy').add(5000, 'test'); return window.__H.board(); });
    const acts = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), bad = [], seen = []; for (const a of R.actions()) { if (/^bag-|^wheel|^door-sea/.test(a.id)) continue; R.walkTo(a.x, a.z, 0, a.storey); T.stepOnly(3); const e0 = R.err(); try { R.run(a.id); T.stepOnly(8); if (R.menu()) { T.api('ui').closeChoice?.(); R.choose(/./); } T.stepOnly(30); T.input.tap('action'); T.stepOnly(20); } catch (e) { bad.push(a.id + ': ' + e.message); } if (R.err() !== e0) bad.push(a.id + ': ' + R.err()); seen.push(a.id); if (R.state() !== 'in') { bad.push(a.id + ' הוציא החוצה'); break; } T.stepOnly(200); } return { n: seen.length, bad }; }); ok('כל הפעולות בכל החדרים רצות', acts.n >= 25 && !acts.bad.length, acts);
    const bag = await page.evaluate(() => { const T = window.__TC3D, R = T.api('city').rooms(), M = R.mem('cruise'), o = []; const at = (id) => { const a = R.actions().find((q) => q.id === id); R.walkTo(a.x, a.z, 0, a.storey); T.stepOnly(8); return R.near(); }; M.bag = 0; M.ticket = false; T.stepOnly(300); o.push(at('bag-ask')); R.run('bag-ask'); o.push(M.bag, at('bag-a')); R.run('bag-a'); o.push(M.bag, at('bag-c')); R.run('bag-c'); o.push(M.bag, !!R.R().carrying()); o.push(at('bag-give')); T.render(); R.run('bag-give'); o.push(M.bag, M.ticket, !!R.R().carrying()); return o; }); ok('המזוודה האבודה: שואלים, מחפשים, מוצאים, מחזירים ומקבלים כרטיס', JSON.stringify(bag) === JSON.stringify(['bag-ask', 1, 'bag-a', 1, 'bag-c', 2, true, 'bag-give', 3, true, false]), bag);
    const ppl = await page.evaluate(() => window.__TC3D.api('city').rooms().R().people.list.map((p) => p.role || p.d.char)); ok('נוסעים וצוות', ppl.length >= 25 && !ppl.some((r) => /nurse|patient/.test(r)), ppl.length);
    await page.close();
  }
} finally { await browser.close(); server.close && server.close(); }
ok('בלי שגיאות ואזהרות', !errs.length, [...new Set(errs)].slice(0, 6));
console.log(fails ? `✗ ${fails} כישלונות` : 'הכול עבר'); process.exit(fails ? 1 : 0);

#!/usr/bin/env node
// מוניות טורבו (systems/taxi): מזמינים מכל מקום לכל מקום, ולכל יעד שתי האפשרויות. לא נתקעים, לא יורדים על הכביש, בקיר או במים.
//   npx vite build && node tests/taxi/taxi.mjs --part=now|watch|rules|ui|terminal [--from=0 --n=5] [--shots=<תיקייה>] · TC3D_DIST — בנייה אחרת. החלקים בלתי תלויים: אפשר במקביל
//   now — "להגיע מיד" · watch — הנסיעה כולה, עם התנועה, עד המדרכה · rules — מתי לא, שמירה באמצע, ירידה באמצע, משימה · ui — המסך והמפה במקלדת ובעכבר · terminal — הדלפק בטרמינל
import fs from 'node:fs';
import { start } from '../qa/world/lib.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], PART = arg('part'), FROM = Number(arg('from')) || 0, N = Number(arg('n')) || 5, on = (p) => !PART || PART === p, SH = arg('shots'); if (SH) fs.mkdirSync(SH, { recursive: true });
const g = await start({ view: SH ? [1366, 768] : [640, 400] }); let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info !== undefined ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
const A = (id, fn, ...a) => g.ev(([i, f, b]) => window.__TC3D.api(i)[f](...b), [id, fn, a]);
const shot = async (name) => { if (SH) { await g.ev(() => window.__TC3D.render()); await g.page.screenshot({ path: `${SH}/${name}.jpg`, type: 'jpeg', quality: 86 }); } };
// 10 מוצאים ו-15 יעדים: עיר, נמל, חווה, הגבעות, שדה התעופה, אי הדקל, אי הדייגים, הצפון
const FROMS = [[1860, 3352], [1830, 1600], [1404, 2780], [3371, 800], [1904, 140], [2262, 1150], [1368, 1810], [1728, -700], [268, 1600], [3241, 3400]];
const DESTS = ['room_cityhall', 'mall', 'room_port', 'farm', 'player_home', 'terminal', 'room_palmhotel', 'north_village', 'skytower', 'funpark', 'room_lighthouse', 'dive', 'fortress', 'garage_old', 'safari'];
await g.ev(async () => {
  const T = window.__TC3D; T.setTime(11); T.api('economy').add(60000, 'בדיקה'); T.api('ui').openMap(); T.render(); window.PL = T.api('ui').places(); T.api('ui').closeMap(); await T.api('taxi').load();
  const P = T.api('player'), W = T.api('world');
  window.TX = {
    at(x, z) { if (P.vehicle()) { P.exit(true); T.simOnly(90); } P.teleport(x, z, 0); T.simOnly(20); const p = P.position(); if (!P.canStand(p.x, p.z) || W.isWater(p.x, p.z)) { const r = P.roadSpot(x, z); P.teleport(r.x, r.z, 0); T.simOnly(10); } },
    dest(id) { const d = window.PL.find((q) => q.id === id); return d && { id, name: d.name, x: d.x, z: d.z }; },
    land(d) { const p = P.position(), wl = W.waterLevel(p.x, p.z) || 0; return { d: Math.round(Math.hypot(p.x - d.x, p.z - d.z)), road: T.api('city').onRoad(p.x, p.z), stand: P.canStand(p.x, p.z), wet: W.isWater(p.x, p.z) && W.raycastGround(p.x, p.z) < wl + 0.05, foot: P.mode() === 'foot', ctl: P.controlEnabled(), pup: P.puppetOn(), x: Math.round(p.x), z: Math.round(p.z) }; },
  };
});
const fine = (r) => r.land && !r.land.road && r.land.stand && !r.land.wet && r.land.foot && r.land.ctl && !r.land.pup;
/** נסיעה שלמה. max — שניות משחק */
const trip = (from, id, mode, max, left) => g.ev(async ([from, id, mode, max, left]) => {
  const T = window.__TC3D, X = T.api('taxi'); if (from) window.TX.at(...from); const d = window.TX.dest(id); if (!d) return { id, err: 'אין יעד' }; const q = X.quote(d); if (q && q.near) return { id, near: true };
  const m0 = T.api('economy').money(), r = X.order(d, mode); if (!r.ok) return { id, err: r.reason, q }; const seen = [], t0 = performance.now(); let t = 0, jams = 0, last = '', stop = 0, still = 0, lx = 0, lz = 0, got = null; T.on && 0;
  for (; t < max && performance.now() - t0 < left; t += 0.5) { T.simOnly(30); if (((t * 2) | 0) % 8 === 0) await new Promise((z) => setTimeout(z, 0)); const s = X.state(), ph = s ? s.ph : '-'; if (ph !== last) { seen.push(ph + '@' + Math.round(t)); last = ph; } if (s && s.ph === 'go') { const p = T.api('player').position(), mv = Math.hypot(p.x - lx, p.z - lz); lx = p.x; lz = p.z; still = mv < 0.3 ? still + 0.5 : 0; stop = Math.max(stop, still); if (mv > 40) jams++; } if (ph === 'wait' && mode === 'watch') { const v = T.api('vehicles').get(s.vid), p = T.api('player').position(); if (v && Math.hypot(v.x - p.x, v.z - p.z) > 18) { const q = T.api('player').roadSpot(v.x, v.z); T.api('player').teleport(q.x, q.z, 0); } } /* הולכים אליה */ if (!s || ph === 'leave') { got = s; break; } }
  T.simOnly(20); return { id, mode, done: last === 'leave' || last === '-', sec: Math.round(t), seen, pay: m0 - T.api('economy').money(), q: q && [q.km, q.watch, q.now, q.walk, !!q.ferry, q.road], skips: jams, stop: Math.round(stop), land: window.TX.land(d), st: last === 'leave' ? null : X.state(), v: got && got.vid };
}, [from, id, mode, max, left]);
const pier = async () => g.ev(() => { const d = window.PL.find((q) => q.id === 'room_ferry'); return [d.x, d.z]; });

try {
  if (on('now')) {
    const R = [], list = []; for (let i = 0; i < 15; i++) list.push([FROMS[i % 10], DESTS[(i * 4 + 3) % 15]], [FROMS[(i + 5) % 10], DESTS[i]]);
    for (const [i, [f, id]] of list.entries()) { if (i < FROM || i >= FROM + N) continue; const r = await trip(f, id, 'now', 60, 15000); R.push(r); console.log('   ', JSON.stringify([i, f, id, r.err || r.near || '', r.sec, r.pay, r.land])); if (SH && i % 5 === 0) await shot('now_' + id); }
    const G = R.filter((r) => !r.near); ok('מגיעים לכל יעד', G.every((r) => r.done), G.filter((r) => !r.done).map((r) => [r.id, r.err, r.st])); ok('יורדים על המדרכה או ליד הדלת: לא בכביש, לא בקיר, לא במים', G.every(fine), G.filter((r) => !fine(r)).map((r) => [r.id, r.land]));
    ok('עד 45 מ׳ מהדלת', G.every((r) => r.land && r.land.d <= 45), G.map((r) => r.land && r.land.d)); ok('המחיר הוא מה שכתוב', G.every((r) => r.pay === r.q[2]), G.map((r) => [r.pay, r.q && r.q[2]])); ok('תוך 20 שניות', G.every((r) => r.sec <= 20), G.map((r) => r.sec));
  }
  if (on('watch')) {
    const R = [], list = []; for (let i = 0; i < 15; i++) list.push([FROMS[(i * 3 + 1) % 10], DESTS[i]]); const T0 = Date.now();
    for (const [i, [f, id]] of list.entries()) { if (i < FROM || i >= FROM + N) continue; const r = await trip(f, id, 'watch', 1500, 150000); R.push(r); console.log('   ', JSON.stringify([i, f, id, r.err || r.near || '', r.sec, 'עצירה ' + r.stop, 'דילוגים ' + r.skips, r.pay, r.q, r.land, r.seen, r.st])); if (SH) await shot('watch_' + id); void T0; }
    const P0 = await pier(), G = R.filter((r) => !r.near && !(r.err && /אין לשם כביש/.test(r.err)));
    ok('כל נסיעה מסתיימת', G.every((r) => r.done), G.filter((r) => !r.done).map((r) => [r.id, r.err, r.st])); ok('יורדים על המדרכה', G.every(fine), G.filter((r) => !fine(r)).map((r) => [r.id, r.land]));
    ok('ליד היעד (או ליד המעבורת, כשנוסעים לאי)', G.every((r) => r.land && (r.q[4] ? Math.hypot(r.land.x - P0[0], r.land.z - P0[1]) < 60 : r.land.d < r.q[3] + 60)), G.map((r) => [r.id, r.land && r.land.d, r.q && r.q[3]])); ok('המונה מסתיים במחיר שכתוב', G.every((r) => r.pay === r.q[1]), G.map((r) => [r.pay, r.q && r.q[1]]));
  }
  if (on('rules')) {
    const ride = (id, mode, sec) => g.ev(([id, mode, sec]) => { const T = window.__TC3D, X = T.api('taxi'), r = X.order(window.TX.dest(id), mode); if (!r.ok) return r.reason; for (let t = 0; t < 40; t++) { T.simOnly(30); const s = X.state(); if (!s || s.ph === 'go') break; } T.simOnly(sec * 60); return X.state(); }, [id, mode, sec]);
    const here = (id) => g.ev((id) => window.TX.land(window.TX.dest(id)), id), sim = (k) => g.ev((k) => window.__TC3D.simOnly(k), k), why = () => A('taxi', 'reason');
    await g.ev(() => window.TX.at(1700, 3352)); ok('ברחוב — אפשר להזמין', (await why()) === null, await why());
    await A('police', 'setWanted', 2, 'test'); ok('המשטרה מחפשת: אין נהג, וכתוב מה לעשות', /המשטרה/.test(await why()) && /ואז/.test(await why()), await why()); await A('police', 'clear', 'test'); await A('police', 'setWanted', 0, 'test'); await sim(10);
    await g.ev(() => { const T = window.__TC3D, i = T.api('home').info(); window.TX.at(i.door.x, i.door.z); T.api('home').enter(); }); await sim(60); ok('בתוך הבית: לצאת לרחוב', /יוצאים לרחוב/.test(await why()), await why()); await A('home', 'exit'); await sim(60);
    // ירידה באמצע הדרך
    await g.ev(() => window.TX.at(1700, 3352)); const m0 = await A('economy', 'money'), s1 = await ride('room_cityhall', 'watch', 12); ok('בדרך', s1 && s1.ph === 'go' && s1.left < s1.len, s1); const st = await A('taxi', 'stopHere'); for (let i = 0; i < 60; i++) { await sim(60); const s = await A('taxi', 'state'); if (!s || s.ph === 'leave') break; }
    await sim(30); const l1 = await here('room_cityhall'), p1 = m0 - (await A('economy', 'money')); ok('"לעצור כאן": יורדים על המדרכה, ומשלמים רק על מה שנסענו', st && !l1.road && l1.stand && l1.foot && l1.ctl && p1 >= 12 && p1 < 25, [l1, p1]);
    // להגיע עכשיו, באמצע
    await sim(600); const m1 = await A('economy', 'money'), s2 = await ride('room_cityhall', 'watch', 12), sx = await A('taxi', 'arrive'); await sim(150); const l2 = await here('room_cityhall'), p2 = m1 - (await A('economy', 'money')); ok('"להגיע עכשיו" באמצע הנסיעה', sx && l2.d < 30 && !l2.road && l2.ctl, [s2 && s2.k, l2, p2]);
    // שמירה וטעינה באמצע נסיעה
    await sim(400); await g.ev(() => window.TX.at(1700, 3352)); const m2 = await A('economy', 'money'), s3 = await ride('mall', 'watch', 15), sv = await A('core', 'save', 'x9'); await sim(300); await A('core', 'load', 'x9'); await sim(60); const l3 = await here('mall'), s4 = await A('taxi', 'state'); ok('שמירה וטעינה באמצע נסיעה: על המדרכה, בלי מונית תקועה ובלי תשלום', s3 && s3.ph === 'go' && sv !== false && !s4 && !l3.road && l3.stand && l3.foot && l3.ctl && !l3.pup && (await A('economy', 'money')) === m2, [s3, l3, s4]);
    ok('היעדים האחרונים נשמרו', (await A('taxi', 'recent')).some((r) => /עירי/.test(r.name)), await A('taxi', 'recent')); ok('אחרי הטעינה אפשר להזמין שוב', (await why()) === null, await why());
    // מהרכב שלי: יורדים ממנו לבד, והוא נשאר במקום
    const car = await g.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); window.TX.at(1700, 3352); const q = T.api('world').nearestRoad(1700, 3352, 60), id = V.spawn('sedan', { x: q.x, z: q.z, heading: q.heading }, { driver: 'none' }); T.simOnly(20); P.enter(id, true); T.simOnly(200); const v0 = V.get(id), X = T.api('taxi'), r = X.order(window.TX.dest('room_cityhall'), 'now'); let t = 0; for (; t < 60; t++) { T.simOnly(30); const s = X.state(); if (!s || s.ph === 'leave') break; } const v1 = V.get(id); return { in: P.vehicle(), r: r.ok || r.reason, t: t / 2, moved: v1 && Math.round(Math.hypot(v1.x - v0.x, v1.z - v0.z)), land: window.TX.land(window.TX.dest('room_cityhall')) }; }); ok('מתוך הרכב שלי: יורדים, והרכב נשאר במקום', car.r === true && !car.in && car.moved < 3 && fine(car), car); await sim(400); await g.ev(() => window.TX.at(1700, 3352));
    // הזמנה חדשה כשהמונית עוד בדרך
    const re = await g.ev(() => { const T = window.__TC3D, X = T.api('taxi'); X.order(window.TX.dest('mall'), 'watch'); T.simOnly(40); const a = X.state(), r = X.order(window.TX.dest('room_port'), 'watch'); T.simOnly(20); const b = X.state(); X.abort('test'); T.simOnly(300); return [a, r.ok, b, X.state()]; }); ok('משנים יעד לפני שהמונית הגיעה', re[1] && re[2] && re[2].name !== re[0].name && !re[3], re);
    // משימות: שלב שדורש רכב מסוים — הודעה; משימה רגילה — מותר, והשלב לא נעקף
    const startM = (id) => g.ev((id) => { const T = window.__TC3D, M = T.api('missions'); if (M.active() && M.abort) M.abort(); M.start(id, { force: true }); for (let i = 0; i < 40; i++) { T.stepOnly(20); const a = M.active(); if (a && !a.intro && !a.scene) break; } const a = M.active(); return a && { id: a.id, step: a.stepId, type: a.type, target: a.target }; }, id);
    const m5 = await startM('m05'); ok('משימה עם רכב מסוים: הודעה ברורה', m5 && /בשלב הזה של המשימה/.test((await why()) || ''), [m5, await why()]);
    let m3 = null, w3 = ''; for (const id of ['m09', 'm10', 'm16', 'm22']) { m3 = await startM(id); w3 = await why(); if (m3 && m3.type === 'drive_to' && w3 === null) break; } const tr = w3 === null ? await trip(null, 'garage_old', 'now', 60, 20000) : null, a3 = await g.ev(() => { const a = window.__TC3D.api('missions').active(); return a && [a.id, a.stepId, a.type]; }); ok('משימה רגילה: מגיעים במונית, והמשימה ממשיכה מאותו מקום', m3 && w3 === null && tr && fine(tr) && a3 && a3[0] === m3.id, [m3, w3, tr && tr.land, a3]);
  }
  if (on('ui')) {
    const H = () => A('taxi', 'hall'), draw = async (k = 6) => { for (let i = 0; i < k; i++) { await g.ev(() => window.__TC3D.render()); await g.page.waitForTimeout(40); } };
    await g.ev(() => { window.__TC3D.api('missions').abort && window.__TC3D.api('missions').active() && window.__TC3D.api('missions').abort(); window.TX.at(1700, 3352); }); for (let i = 0; i < 20; i++) { await g.step(60); await g.page.waitForTimeout(250); if (!(await g.ev(() => document.querySelector('.phone-wrap').classList.contains('on')))) break; } await A('ui', 'openPhone'); await g.step(4); await draw(2); await g.page.locator('.phone [data-id="taxi"], .phone [data-app="taxi"]').first().click(); await g.page.waitForTimeout(500); await draw(20);
    let h = await H(); ok('הטלפון פותח את המסך', !!h && h.n > 50 && /₪/.test(h.watch[0]) && /₪/.test(h.now[0]), h && [h.n, h.quick, h.watch, h.now]); ok('היעדים בתמונות', h.ready >= 3 && h.hero, [h.ready, h.hero]); await shot('hall');
    await g.page.keyboard.press('ArrowLeft'); const h1 = await H(); ok('חצים בוחרים יעד אחר', h1.cur.id !== h.cur.id, [h.cur.name, h1.cur.name]); await g.page.keyboard.press('Enter'); ok('Enter עובר לשני הכפתורים', (await H()).focus === 'watch', (await H()).focus); await g.page.keyboard.press('ArrowDown'); ok('חץ למטה: להגיע מיד', (await H()).focus === 'now'); await shot('hall_go'); await g.page.keyboard.press('Escape'); ok('Esc חוזר לרשימה', (await H()).at === 'list');
    await g.page.keyboard.press('e'); ok('אות הולכת ישר לחיפוש (גם E, שהיא ק׳)', (await H()).q === 'e', await H() && (await H()).q); await g.page.keyboard.press('Backspace'); await g.page.keyboard.type('אקווריום'); await draw(4); const h2 = await H(); ok('מקלידים ומוצאים', h2.q === 'אקווריום' && /אקווריום/.test(h2.cur.name), [h2.q, h2.cur]); await draw(6); await shot('hall_search'); await g.page.keyboard.press('Escape'); ok('Esc מנקה את החיפוש', (await H()).q === ''); await g.page.keyboard.press('Escape'); ok('Esc סוגר', (await H()) === null);
    // המפה: לחיצה על מקום, ו"מונית לכאן"
    await A('ui', 'openMap'); await g.step(2); await draw(3); const box = g.page.viewportSize(); await g.page.mouse.click(box.width * 0.42, box.height * 0.5); await g.step(2); await draw(3); await shot('map'); const btn = g.page.locator('.fullmap .info .cab'); ok('במפה יש "מונית לכאן"', await btn.count() === 1); await btn.click(); await g.page.waitForTimeout(300); await draw(10); const h3 = await H(); ok('ומשם ישר לשני הכפתורים', h3 && h3.at === 'go' && /סימנת במפה/.test(h3.quick[0][1]), h3 && [h3.at, h3.quick[0], h3.focus]); await shot('hall_map');
    await g.page.locator('.taxihall .tx-go.now').click(); await g.step(4); ok('לחיצת עכבר מזמינה', (await H()) === null && !!(await A('taxi', 'state')), await A('taxi', 'state')); await A('taxi', 'abort', 'test'); await g.step(260);
  }
  if (on('terminal')) { // הטרמינל: הדלפק מוביל לאותו מסך
    const H = () => A('taxi', 'hall'), draw = async (k = 6) => { for (let i = 0; i < k; i++) { await g.ev(() => window.__TC3D.render()); await g.page.waitForTimeout(40); } };
    await g.ev(() => { window.__TC3D.api('city').terminal().enter(); }); for (let i = 0; i < 40; i++) { await g.step(10); await g.page.waitForTimeout(250); if (await g.ev(() => window.__TC3D.api('city').terminal().inside())) break; }
    await g.step(30); await g.ev(() => { const X = window.__TC3D.api('city').terminal(), a = X.actions().find((q) => q.id === 'rental'); X.walkTo(a.x, a.z); }); await g.step(20); await g.tap('KeyF', 6); await g.page.waitForTimeout(500); const tm = await g.ev(() => window.__TC3D.api('city').terminal().menu()); await draw(4); await shot('terminal_menu');
    ok('הטרמינל: בדלפק אפשר להזמין מונית', !!tm && /מונית/.test(tm.options[0]), tm); await g.page.keyboard.press('Digit1'); await g.step(2); await g.page.keyboard.press('KeyF'); for (let i = 0; i < 20 && !(await H()); i++) { await g.step(10); await g.page.waitForTimeout(200); } await draw(8); ok('יוצאים לתחנה, והמסך נפתח', !!(await H()), await H() && (await H()).why); await shot('hall_terminal');
  }
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3));
  { const st = await g.ev(() => Object.entries(window.__TC3D.state().systems).filter(([, v]) => v !== 'ok' && v !== 'stub')); ok('שום מערכת לא נפלה', !st.length, st); }
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end(); console.log(`\n${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// בדיקת השמיים (r9-sky): מצנחים, כדורים פורחים וספינת אוויר. node tests/air/sky.mjs [chute] [exit] [chutesave] [balloon] [ship] [--no-build]
// chute — 30 קפיצות מגבהים וממקומות שונים בלי היתקעות · exit — E במסוק ובמטוס, והכלי חוזר למנחת · chutesave — שמירה וטעינה באמצע
import { start, ok, finish, argv, SHOTS } from './lib.mjs';
const want = argv.filter((a) => !a.startsWith('-')), on = (n) => !want.length || want.includes(n), S = await start();
async function game(q = '') {
  const { page, errors } = await S.open('?test&keys&nosave&nomenu&seed=7&quality=low&tod=11' + q); page.setDefaultTimeout(240000);
  await page.evaluate(async () => {
    window.T = __TC3D; window.V = T.api('vehicles'); window.A = V.air; window.P = T.api('player'); window.K = T.api('sky'); window.W = T.api('world'); window.L = (n) => T.engine.loop.step(n, false); P.exit(); L(90); T.api('economy').add(50000, 'test'); const R = T.api('air'); if (R && R.grant) { R.grant('LIC-14'); R.grant('LIC-16'); } await K.load(); L(2);
    window.key = (k, n = 1) => { T.input.hold(k); L(n); T.input.release(k); L(1); };
    // עומדים, השליטה חזרה, ואפשר ללכת לפחות לכיוון אחד
    window.walks = () => { let best = 0; for (const k of ['up', 'right', 'down', 'left']) { const a = P.position(); key(k, 70); const b = P.position(); best = Math.max(best, Math.hypot(a.x - b.x, a.z - b.z)); if (best > 1.2) break; } return best; };
    window.fallDown = (max = 200) => { let t = 0; for (; t < max && K.busy() === 'chute'; t += 0.5) L(30); return t; };
    window.chute = (m = 'anan') => { const s = K.main(); T.sky = s; return s; };
  }); return { page, errors, ev: (f, a) => page.evaluate(f, a), shot: async (n) => { await page.evaluate(() => T.step(2)); await page.screenshot({ path: `${SHOTS}/sky_${n}.png` }).catch(() => {}); } };
}
const tidy = (g, name) => ok('בלי שגיאות: ' + name, g.errors.length === 0, g.errors.slice(0, 2).join(' | '));

if (on('chute')) {
  const g = await game();
  // [שם, x, z, גובה מעל פני השטח, מקשים בנפילה, מקשים במצנח]
  const list = [['מרכז העסקים', 2100, 1650, 400, [], []], ['ליד מגדל הרקיע', 2158, 1700, 450, ['up'], ['up']], ['מעל המגדל', 2160, 1805, 560, [], []], ['כיכר העיר', 1950, 1500, 300, ['down'], ['down']], ['נמוך מאוד', 2000, 2100, 40, [], []], ['נמוך', 1500, 2300, 60, [], ['left']], ['שדה התעופה', 1800, 3600, 500, ['up'], ['down']], ['הטרמינל', 1500, 3300, 350, [], []], ['הנמל', 900, 3000, 300, [], ['right']], ['הטיילת', 800, 1900, 300, [], ['up']], ['לב הים', 300, 1500, 300, [], []], ['הים ליד החוף', 600, 1600, 200, [], ['right']], ['האי', 480, 2000, 300, [], []], ['המרינה', 880, 1120, 260, [], ['down']], ['הנהר', 2000, 1200, 260, [], []], ['הגבעות', 3200, 700, 300, [], []], ['המבצר', 3530, 372, 250, [], []], ['החווה', 3300, 2900, 400, ['left'], []], ['הספארי', 3500, 2300, 380, [], []], ['היער בצפון', 2000, -600, 350, [], []], ['כפר הצפון', 1500, -900, 300, ['up'], ['up']], ['פינת המפה', 60, 60, 300, ['up'], ['up']], ['מעבר לקצה', 3950, 3950, 300, ['up'], ['up']], ['בית החולים', 2500, 2300, 300, [], []], ['המלון', 1100, 1700, 300, ['down'], ['down']], ['הקניון', 2900, 1900, 300, [], ['left']], ['הפארק', 1700, 1000, 300, [], []], ['השכונות', 2800, 2700, 350, ['right'], ['right']], ['הכי גבוה', 2400, 1500, 600, ['up'], []], ['בין המגדלים', 2050, 1750, 180, [], ['up']]];
  const run = (q) => g.ev(([name, x, z, h, a, b]) => {
    K.abort(); P.teleport(2000, 2000, 0); L(5); const gy = Math.max(0, W.heightAt(x, z) || 0), n0 = K.info().n.jumps; K.main().chute().start({ x, z, y: gy + h, heading: (x * 7 + z) % 6.28, vx: 4, vz: 3, vy: 0, from: 'heli' }); const keys = (l, on2) => l.forEach((k) => T.input[on2 ? 'hold' : 'release'](k));
    let t = 0, bad = '', opened = 0, hit = 0; keys(a, true); for (; t < 260; t += 0.25) { const s0 = K.state(); L(15); const s = K.state(); if (!s || s.ph === 'roof') break; if (![s.x, s.y, s.z].every(Number.isFinite)) { bad = 'מספר לא תקין'; break; } if (s.ph === 'canopy' && !opened) { opened = s.agl; keys(a, false); keys(b, true); } if (s.ph === 'land' && s0 && s0.ph === 'canopy') { hit = -s0.vy; keys(b, false); } if (s.ph === 'swim' && t > 230) key('action'); if (s.ph === 'swim' && !s.f) { keys(b, false); if (t % 20 < 0.3) key('action', 1); } }
    T.input.clear(); let roof = false; const r = K.state(); if (r && r.ph === 'roof') { roof = true; const w0 = walks(); if (w0 < 0.8) bad = 'תקוע על הגג ' + w0.toFixed(1); if (r.h >= 32 && K.info().chute) key('radio'); else key('action'); L(90); }
    const st = T.api('city').decks().active(); L(60); const w = st ? 9 : walks(), p = P.position(), under = p.y < (W.heightAt(p.x, p.z) || 0) - 1; if (st) { T.api('city').decks().close(); }
    return { name, t, opened: Math.round(opened), hit: +hit.toFixed(1), roof, st, walk: +w.toFixed(1), mode: P.mode(), ctl: P.controlEnabled(), busy: K.busy(), n: K.info().n.jumps - n0, bad, under, water: W.isWater(p.x, p.z) && p.y < -0.5, x: Math.round(p.x), z: Math.round(p.z) };
  }, q);
  let good = 0; const worst = []; for (const q of list) { const r = await run(q); const pass = !r.bad && r.walk > 1 && r.mode === 'foot' && r.ctl && !r.busy && !r.under && !r.water && r.hit < 5.5 && r.n >= 1; if (pass) good++; else worst.push(r); if (argv.includes('-v') || !pass) console.log((pass ? '  · ' : '  ✗ ') + JSON.stringify(r)); }
  ok('30 קפיצות בלי היתקעות, והנחיתה תמיד רכה', good === list.length, `${good}/${list.length}`);
  ok('כל המערכות תקינות', await g.ev(() => Object.values(T.statuses()).every((v) => v === 'ok' || v === 'stub'))); tidy(g, 'קפיצות'); await g.page.close();
}
if (on('exit')) {
  const g = await game();
  const r0 = await g.ev(() => { const p = A.pad('airport_heli'); window.h = A.spawn('heli_light', { x: 2100, z: 2500, heading: 1, alt: 160 }); P.enter(h); L(20); key('use'); L(10); return { veh: P.vehicle() === h, p: !!p }; }); ok('בלי מצנח E באוויר לא מוציא', r0.veh);
  const r1 = await g.ev(() => { K.main().startCourse(); L(30); const s = K.state(); return s && { ph: s.ph, course: s.course, agl: Math.round(s.agl), mode: P.mode() }; }); ok('הקורס: המסוק מעלה וקופצים', r1 && r1.course && r1.agl > 400 && r1.mode === 'sky', JSON.stringify(r1));
  const r2 = await g.ev(() => { L(120); key('action'); const s = K.state(); fallDown(); L(60); if (K.busy()) K.abort(); return { ph: s && s.ph, chute: K.info().chute, jumps: K.info().n.jumps }; }); ok('F פותח, ובסוף הקורס יש מצנח', r2.ph === 'canopy' && r2.chute && r2.jumps === 1, JSON.stringify(r2));
  for (const [type, alt] of [['heli_light', 200], ['plane_light', 260]]) {
    const r = await g.ev(([type, alt]) => { K.abort(); const id = A.spawn(type, { x: 2100, z: 2450, heading: 0.5, alt }); P.enter(id); L(60); const in1 = P.vehicle() === id; key('use'); const s = K.state(), out = P.vehicle(); L(60); const q = A.state(id); let t = 0; for (; t < 60 && !(A.state(id) && A.state(id).ground); t++) L(60); const e = A.state(id); fallDown(); L(40); if (K.busy()) K.abort(); return { in1, jumped: !!s, out, up: q && q.y > 100, ground: e && e.ground, pad: e && e.pad, dmg: e && e.damage, t }; }, [type, alt]);
    ok(`${type}: E באוויר קופץ, והכלי חוזר למנחת בלי נזק`, r.in1 && r.jumped && !r.out && r.up && r.ground && r.pad && !r.dmg, JSON.stringify(r));
  }
  const r4 = await g.ev(() => { const id = A.spawn('heli_light', { x: 2100, z: 2450, heading: 0.5, alt: 15 }); P.enter(id); L(30); key('use'); const r = P.vehicle() === id; A.recover(id); L(30); P.exit(); L(30); return r; }); ok('נמוך מדי: לא קופצים', r4);
  const r6 = await g.ev(() => { K.abort(); const D = T.api('city').decks(), out = []; for (const j of K.main().jumps()) { K.abort(); if (j.id === 'skytower') D.open('skytower_pad'); P.teleport(j.x, j.z, j.h, j.y); L(30); const near = T.api('ui').placeNear ? T.api('ui').placeNear() : ''; key('action'); L(20); const s = K.state(); L(120); const q = K.state(); out.push([j.id, near, s && s.from, q && q.ph, q && Math.round(q.agl)]); fallDown(); L(60); if (K.busy()) K.abort(); } return out; }); ok('קופצים ב-F ממרפסת המגדל ומהמבצר', r6.length === 2 && r6.every((q) => q[2] === 'deck'), JSON.stringify(r6));
  const r5 = await g.ev(() => { const M = T.api('missions'), a = (M.available() || [])[0]; M.start(a.id || a); L(200); const m0 = M.active(); K.main().chute().start({ x: 2100, y: 300, z: 1500, heading: 0 }); fallDown(); L(60); if (K.busy()) K.abort(); const m1 = M.active(); return [m0 && m0.id, m1 && m1.id]; }); ok('משימה פעילה לא נשברת בקפיצה', r5[0] && r5[0] === r5[1], r5.join());
  tidy(g, 'יציאה'); await g.page.close();
}
if (on('chutesave')) {
  const g = await game();
  for (const [name, sec] of [['בנפילה', 60], ['עם המצנח', 420]]) {
    const r = await g.ev((n) => { K.main().chute().start({ x: 2100, y: 420, z: 1500, heading: 1, vx: 3, vz: 0, vy: 0 }); if (n > 100) { L(120); key('action'); } L(n); const s = K.state(); T.save('sky'); L(60); T.load('sky'); L(60); const p = P.position(); return { ph: s.ph, busy: K.busy(), mode: P.mode(), ctl: P.controlEnabled(), y: +p.y.toFixed(1), g: +(W.heightAt(p.x, p.z) || 0).toFixed(1), d: Math.round(Math.hypot(p.x - s.x, p.z - s.z)), walk: +walks().toFixed(1), pup: P.puppetOn() }; }, sec);
    ok(`שמירה וטעינה ${name}: עומדים על הקרקע ליד`, !r.busy && r.mode === 'foot' && r.ctl && !r.pup && Math.abs(r.y - r.g) < 1.5 && r.walk > 1 && r.d < 200, JSON.stringify(r));
  } tidy(g, 'שמירה'); await g.page.close();
}
if (on('balloon')) {
  const g = await game('&tod=17'); const B = (f, a) => g.ev(f, a); await B(async () => { T.api('core').setTime(17, 2); window.BL = K.main().balloons(); await BL.prepare(); P.teleport(BL.field.x, BL.field.z + 36, 0); T.step(2); });
  const fl = await B(() => { const out = []; for (const h of [5, 6.4, 8, 12, 16.3, 17.5, 18.6, 20]) { T.api('core').setTime(h, 2); T.step(2); out.push([h, BL.flock().length, BL.count()]); } T.api('core').setTime(18.5, 6); T.step(2); const fri = BL.count(); T.api('core').setTime(17, 2); T.step(2); return { out, fri }; }); ok('הלהקה: ריק בלילה, מלא בבוקר ובשקיעה, ואין ערב שישי', fl.out[0][1] === 0 && fl.out[2][1] >= 6 && fl.out[5][1] >= 6 && fl.out[7][1] === 0 && fl.out[3][1] === 1 && fl.fri <= 1, JSON.stringify(fl));
  const r1 = await B(() => { BL.start({}); const s0 = K.state(); T.input.hold('handbrake'); L(420); T.input.release('handbrake'); const s1 = K.state(); let t = 0; for (; t < 400 && !(K.state().land > 0.4); t++) L(30); const s2 = K.state(); key('use'); L(30); return { up: Math.round(s1.agl), t: t / 2, moved: Math.round(Math.hypot(s2.x - s0.x, s2.z - s0.z)), busy: K.busy(), mode: P.mode(), walk: +walks().toFixed(1), cam: s1.cam }; }); ok('רווח מעלה, עוזבים ויורדים, הרוח מסיעה, נוחתים ויורדים מהסל', r1.up > 15 && r1.moved > 5 && !r1.busy && r1.mode === 'foot' && r1.walk > 1, JSON.stringify(r1));
  const r2 = await B(() => { BL.start({ tour: { t: 0 } }); let t = 0, top = 0, far = 0; const f = BL.field; for (; t < 600 && K.busy(); t++) { L(30); const s = K.state(); if (s) { top = Math.max(top, s.agl); far = Math.max(far, Math.hypot(s.x - f.x, s.z - f.z)); } } const p = P.position(); return { sec: t / 2, top: Math.round(top), far: Math.round(far), home: Math.round(Math.hypot(p.x - f.x, p.z - f.z)), busy: K.busy(), walk: +walks().toFixed(1) }; }); ok('שיט מודרך: יוצא, רואים נוף, וחוזר לשדה לבד', !r2.busy && r2.top > 90 && r2.far > 200 && r2.home < 70 && r2.walk > 1 && r2.sec < 200, JSON.stringify(r2));
  const r3 = await B(() => { K.main(); BL.start({}); BL.putAt({ x: 2100, z: 1500, y: 90 }); let min = 1e9, ok2 = true; for (let i = 0; i < 160; i++) { L(30); const s = K.state(); if (!s || ![s.x, s.y, s.z].every(Number.isFinite)) { ok2 = false; break; } min = Math.min(min, s.agl); } const s = K.state(); return { ok2, min: +min.toFixed(1), y: Math.round(s.y), over: s.over }; }); ok('בין מגדלים: לא נתקעים בקיר', r3.ok2 && r3.min > -0.5, JSON.stringify(r3));
  const r4 = await B(() => { BL.putAt({ x: 700, z: 1500, y: 60 }); T.input.hold('down'); L(1500); T.input.release('down'); const a = K.state(); key('use'); const still = K.busy(); T.save('sky'); L(30); T.load('sky'); L(60); const p = P.position(), f = BL.field; return { y: +a.y.toFixed(1), over: a.over, still, busy: K.busy(), mode: P.mode(), ctl: P.controlEnabled(), d: Math.round(Math.hypot(p.x - f.x, p.z - f.z)), walk: +walks().toFixed(1) }; }); ok('מעל מים לא שוקעים; שמירה וטעינה באמצע השיט — בשדה', r4.y > 0.8 && r4.still === 'balloon' && !r4.busy && r4.mode === 'foot' && r4.ctl && r4.d < 60 && r4.walk > 1, JSON.stringify(r4)); tidy(g, 'כדורים'); await g.page.close();
}
await S.close(); finish();

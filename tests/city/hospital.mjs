#!/usr/bin/env node
// בית החולים (r9-hospital): המעלית שבפנים אל הגג האמיתי ובחזרה, ההליכה על הגג, המשקפות, וצילומים מכל הצדדים.
// node tests/city/hospital.mjs [roof] [outside] [shots] [--no-build] [--q=low|high] · TC3D_DIST, TC3D_SHOTS כמו ב-tests/air/lib.mjs
import { start, ok, finish, SHOTS, argv } from '../air/lib.mjs';
const want = argv.filter((a) => !a.startsWith('-')), on = (n) => !want.length || want.includes(n), Q = (argv.find((a) => a.startsWith('--q=')) || '--q=low').slice(4);
const S = await start();
const boot = async (tod = 12) => { const o = await S.open(`?test&keys&nosave&nomenu&seed=7&quality=${Q}&tod=${tod}`); await o.page.evaluate(() => { window.T = __TC3D; window.P = T.api('player'); window.C = T.api('city'); P.exit(); T.stepOnly(30); }); return o; };
const wait = async (page, f, a, n = 80) => { for (let i = 0; i < n; i++) { if (await page.evaluate(f, a)) return true; await page.evaluate(() => T.step(5)); await page.waitForTimeout(100); } return false; };
const shot = async (page, name) => { await page.evaluate(() => T.step(3)); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 82 }); };

if (on('roof')) {
  const { page, errors } = await boot(15);
  const inRoom = () => page.evaluate(() => ({ b: C.rooms().building(), r: C.rooms().room(), deck: C.decks().active(), p: P.position() }));
  const choose = async (n) => { await page.keyboard.press('Digit' + n); await page.evaluate(() => T.step(4)); await page.waitForTimeout(150); if (await page.evaluate(() => T.api('ui').isOpen && !!document.querySelector('.choice.on'))) await page.keyboard.press('KeyF'); await page.evaluate(() => T.step(6)); };
  for (let k = 0; k < 4; k++) {
    await page.evaluate(() => { C.rooms().enter('hospital', { room: 'lifts', at: [-25.6, -14], yaw: Math.PI / 2, force: true, keep: true }); });
    ok('בתוך המבנה, ליד המעלית', await wait(page, () => C.rooms().building() === 'hospital'), JSON.stringify(await inRoom()));
    await page.evaluate(() => T.step(40)); await page.keyboard.press('KeyF'); await page.evaluate(() => T.step(10)); await page.waitForTimeout(600);
    if (!k) await shot(page, 'lift_menu');
    await choose(3); // 1 — קומה 1, 2 — קומה 2, 3 — הגג (תמיד אחרון)
    const up = await wait(page, () => C.decks().active() === 'hospital_roof'); const s = await inRoom(); ok('עומדים על הגג האמיתי', up && s.p.y > 30 && !s.b, JSON.stringify(s));
    await page.evaluate(() => T.step(60)); if (!k) await shot(page, 'roof_arrive');
    await page.keyboard.press('KeyF'); await page.evaluate(() => T.step(10)); await page.waitForTimeout(500);
    await choose([1, 2, 3, 1][k]);
    const dn = await wait(page, () => C.rooms().building() === 'hospital' && !C.decks().active()); const d = await inRoom(); ok(['יורדים אל האולם', 'יורדים לקומה 1', 'יורדים לקומה 2', 'ושוב אל האולם'][k], dn && d.r === ['lifts', 'lifts1', 'lifts2', 'lifts'][k], JSON.stringify(d));
    await page.evaluate(() => { C.rooms().exit && C.rooms().exit('main'); T.step(60); });
    const o = await page.evaluate(() => { const p = P.position(); return { dy: p.y - T.api('world').heightAt(p.x, p.z), x: p.x, z: p.z }; }); ok('יוצאים מהדלת אל הרחוב', Math.abs(o.dy) < 0.6 && !(await inRoom()).b, JSON.stringify(o));
  }
  // הליכה: מהמעלית סביב המנחת אל המרפסת, לאורך כל המעקה, ולא נופלים
  const walk = await page.evaluate(() => {
    const D = C.decks(), d = D.def('hospital_roof'), L = d.L, r = L.roof, out = { y0: r.y, min: 1e9, bad: [] };
    D.open('hospital_roof'); T.stepOnly(10);
    const free = (x, z) => d.ground(x, z) != null && !d.boxes.some((b) => x > b.minX - 0.35 && x < b.maxX + 0.35 && z > b.minZ - 0.35 && z < b.maxZ + 0.35);
    const pts = [[L.lift.x - 5, L.pad.z], [L.pad.x + 10.5, L.pad.z + 11], [L.pad.x - 8, L.pad.z + 11], [r.x0 + 2.2, L.pad.z + 11], [r.x0 + 2.2, L.pad.z - 11], [L.pad.x + 9, L.pad.z - 11], [L.lift.x - 5, L.pad.z - 2]];
    for (const [x, z] of pts) if (!free(x, z)) out.bad.push([x, z]);
    const send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true }));
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; P.teleport(ax, az, Math.atan2(bx - ax, -(bz - az))); T.stepOnly(8); send('keydown', 'KeyW'); let hit = false;
      for (let k = 0; k < 500 && !hit; k++) { T.stepOnly(3); const p = P.position(); out.min = Math.min(out.min, p.y); hit = Math.hypot(p.x - bx, p.z - bz) < 1.6; }
      send('keyup', 'KeyW'); T.stepOnly(4); const p = P.position(); if (!hit) out.bad.push(['לא הגיע', i, Math.round(p.x), Math.round(p.z)]);
    }
    // ישר אל המעקה — נעצרים
    P.teleport(r.x0 + 3, L.pad.z + 2, -Math.PI / 2); T.stepOnly(5); send('keydown', 'KeyW'); T.stepOnly(240); send('keyup', 'KeyW'); const p = P.position(); out.edge = p.x - r.x0; out.ey = p.y; return out;
  });
  ok('הולכים סביב המנחת ולאורך כל המרפסת', !walk.bad.length && walk.min > walk.y0 - 0.1, JSON.stringify(walk)); ok('המעקה עוצר', walk.edge > 0.3 && walk.ey > walk.y0 - 0.1, String(walk.edge));
  const sc = await page.evaluate(() => { const D = C.decks(), a = D.actions().filter((q) => q.id.startsWith('scope')).map((q) => q.id); D.run(a[0]); T.step(5); const on = D.scoping(); T.input.press && T.input.press('action'); return { a, on }; });
  ok('שלוש משקפות', sc.a.length === 3 && sc.on, JSON.stringify(sc)); await shot(page, 'scope');
  ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | ')); await page.close();
}
if (on('outside')) { // הפיתוח שבחוץ: נוסעים מסוף הרחוב אל המיון ואל החניון, לוקחים אמבולנס, והולכים על הקרקע
  const { page, errors } = await boot(12), O = [2585, 1275];
  const drive = (from, h, pts, R = 3.2, type = 'ambulance') => page.evaluate(([O, from, h, pts, R, type]) => {
    const V = T.api('vehicles'), id = V.spawn(type, { x: O[0] + from[0], z: O[1] + from[1], heading: h }, { driver: 'none' }); P.teleport(O[0] + from[0] - 2, O[1] + from[1], h); T.stepOnly(20); P.enter(id); T.stepOnly(90);
    const send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true })), held = new Set(), set = (ks) => { for (const k of [...held]) if (!ks.includes(k)) { send('keyup', k); held.delete(k); } for (const k of ks) if (!held.has(k)) { send('keydown', k); held.add(k); } }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    let i = 0, n = 0; for (; n < 700 && i < pts.length; n++) { const v = V.get(id), dx = O[0] + pts[i][0] - v.x, dz = O[1] + pts[i][1] - v.z; if (Math.hypot(dx, dz) < R) { i++; continue; } const a = wrap(Math.atan2(dx, -dz) - v.heading), k = []; if (Math.abs(v.speed) < (Math.abs(a) > 0.4 ? 3.5 : 6)) k.push('KeyW'); else if (Math.abs(v.speed) > 7) k.push('KeyS'); if (a > 0.08) k.push('KeyD'); else if (a < -0.08) k.push('KeyA'); set(k); T.stepOnly(6); }
    set([]); const v = V.get(id), r = { i, of: pts.length, n, x: Math.round(v.x - O[0]), z: Math.round(v.z - O[1]), dmg: v.damage }; P.exit(true); T.stepOnly(60); V.despawn(id); return r;
  }, [O, from, h, pts, R, type]);
  const a = await drive([90, -50], Math.PI, [[88.6, -30], [86.4, -20], [78, -16], [62, -16], [50, -14], [44, -7]]); ok('מרחוב המנגו עד דלת המיון', a.i === a.of && a.dmg < 0.02, JSON.stringify(a));
  const b = await drive([15, -36], Math.PI + 0.72, [[4, -23], [-2, -16.5], [-10.3, -12], [-10.3, 6], [-10.3, 34]]); ok('מרחוב הלימון עד סוף החניון', b.i === b.of && b.dmg < 0.02, JSON.stringify(b));
  const u = await drive([87.5, -24], Math.PI, [[90, -14], [98, -7.6], [107, -10], [104, -18], [94, -20], [91, -46]], 5); ok('מהכניסה מסתובבים ברחבה וחוזרים לרחוב', u.i === u.of && u.dmg < 0.02, JSON.stringify(u));
  const e = await drive([26.6, -10], 0, [[32, -15], [50, -16.4], [74, -16.4], [84, -19], [88, -27], [91, -46]]); ok('מהמפרץ של המיון מזרחה, אל רחוב המנגו', e.i === e.of && e.dmg < 0.02, JSON.stringify(e));
  const g = await drive([26.6, -10], 0, [[20, -15], [8, -17], [2, -23], [11, -34], [18, -42]]); ok('מהמפרץ של המיון מערבה, אל רחוב הלימון', g.i === g.of && g.dmg < 0.02, JSON.stringify(g));
  const amb = await page.evaluate(async (O) => { P.teleport(O[0] + 24.6, O[1] - 7.4, -Math.PI / 2); for (let k = 0; k < 40; k++) { T.stepOnly(10); await new Promise((r) => setTimeout(r, 60)); } const n = T.api('vehicles').list().filter((v) => v.type === 'ambulance' && Math.hypot(v.x - O[0] - 24, v.z - O[1] + 7) < 12); return { n: n.length, slots: C.parkedSlots().filter((s) => s.type === 'ambulance' && s.z > 1200 && s.z < 1290).length, lot: C.parkedSlots().filter((s) => s.x > 2565 && s.x < 2584 && s.z > 1260 && s.z < 1325).length }; }, O);
  await page.keyboard.press('KeyE'); const inn = await page.evaluate(() => { T.stepOnly(120); const id = P.vehicle(), v = id && T.api('vehicles').get(id); return v ? v.type : P.mode(); }); ok('שלושה אמבולנסים חונים, ו-E מכניס לאחד', amb.slots === 3 && inn === 'ambulance', JSON.stringify({ ...amb, inn })); ok('החניון מלא ברכבים', amb.lot >= 12, String(amb.lot));
  await page.evaluate(() => { P.exit(true); T.stepOnly(90); });
  const w = await page.evaluate((O) => { const out = []; for (const [n, pts] of Object.entries({ entry: [[82, -10], [77, -3.4]], garden: [[120.7, -10], [120.7, 36]], lot: [[-0.7, -2], [-0.7, 40]] })) { const [a, b] = pts.map((p) => [p[0] + O[0], p[1] + O[1]]); P.teleport(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1]))); T.stepOnly(8); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); let hit = false; for (let k = 0; k < 600 && !hit; k++) { T.stepOnly(4); const p = P.position(); hit = Math.hypot(p.x - b[0], p.z - b[1]) < 1.8; } window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); const p = P.position(); out.push([n, hit, Math.round(p.x - O[0]), Math.round(p.z - O[1]), +(p.y - T.api('world').heightAt(p.x, p.z)).toFixed(2)]); } return out; }, O);
  ok('הולכים: רחבת הכניסה, גינה, חניון', w.every((q) => q[1] && Math.abs(q[4]) < 0.5), JSON.stringify(w)); ok('בלי שגיאות', !errors.length, errors.slice(0, 2).join(' | ')); await page.close();
}
if (on('shots')) {
  const { page, errors } = await boot(15);
  const VIEWS = {
    roof_city: { deck: 1, spot: 'view' }, roof_back: { deck: 1, at: [2586, 1303, 2.0] },
    // [מאיפה x, גובה מהקרקע, z → לאן x, גובה, z, שדה ראייה], מהפינה הצפון־מערבית של הבניין
    front: [62, 26, -78, 60, 6, 0, 60], north: [77, 4, -48, 72, 7, 0, 70], west: [-62, 14, 20, 10, 10, 20, 62], south: [55, 16, 118, 55, 8, 60, 62], east: [176, 16, -6, 90, 6, 20, 62], air: [-85, 105, -85, 55, 0, 30, 55],
    top: [86, 24, -20, 86, 0, -21, 70], top2: [4, 24, -20, 4, 0, -21, 70],
    entry: [84, 1.7, -22, 74, 5, 0, 68], er: [58, 1.7, -23, 44, 3, 0, 68], amb: [36, 1.7, -15, 26, 1, -5, 60], lot: [-3, 1.8, -13, -12, 1, 20, 65], garden: [121, 1.8, -13, 120, 1, 20, 65], play: [126, 1.7, 21, 116, 1, 30, 60], sign: [98, 1.8, -24, 95, 2, -8, 60],
  };
  const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), tods = argv.includes('--night') ? [22] : argv.includes('--day') ? [15] : [15, 22];
  for (const tod of tods) {
    await page.evaluate((t) => { T.api('core') && T.api('core').setTime ? T.api('core').setTime(t) : 0; if (T.engine && T.engine.clock) T.engine.clock.tod = t; P.teleport(2668, 1247, Math.PI); T.stepOnly(200); }, tod);
    for (const [n, v] of Object.entries(VIEWS)) {
      if (only.length && !only.includes(n)) continue;
      await page.evaluate((v) => { const R = T.api('render'), D = C.decks(); D.close(); if (v.deck) { R.setCameraOverride(null); D.open('hospital_roof', v.at ? { at: { x: v.at[0], z: v.at[1], heading: v.at[2] } } : { spot: v.spot }); T.step(90); return; } const c = [...v], H = T.api('world').heightAt; for (const k of [0, 3]) { c[k] += 2585; c[k + 2] += 1275; c[k + 1] += H(c[k], c[k + 2]); } R.setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6] }); T.step(12); }, v);
      await shot(page, `${n}_${tod > 18 ? 'night' : 'day'}_${Q}`);
    }
  }
  console.log(SHOTS, errors.slice(0, 3)); await page.close();
}
await S.close(); finish();

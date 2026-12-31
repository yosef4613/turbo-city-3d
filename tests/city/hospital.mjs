#!/usr/bin/env node
// בית החולים (r9-hospital): המעלית שבפנים אל הגג האמיתי ובחזרה, ההליכה על הגג, המשקפות, וצילומים מכל הצדדים.
// node tests/city/hospital.mjs [roof] [shots] [--no-build] [--q=low|high] · TC3D_DIST, TC3D_SHOTS כמו ב-tests/air/lib.mjs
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
  for (let k = 0; k < 2; k++) {
    await page.evaluate(() => { C.rooms().enter('hospital', { room: 'lifts', at: [-25.6, -14], yaw: Math.PI / 2, force: true, keep: true }); });
    ok('בתוך המבנה, ליד המעלית', await wait(page, () => C.rooms().building() === 'hospital'), JSON.stringify(await inRoom()));
    await page.evaluate(() => T.step(40)); await page.keyboard.press('KeyF'); await page.evaluate(() => T.step(10)); await page.waitForTimeout(600);
    if (!k) await shot(page, 'lift_menu');
    await choose(3); // 1 — קומה 1, 2 — קומה 2, 3 — הגג (תמיד אחרון)
    const up = await wait(page, () => C.decks().active() === 'hospital_roof'); const s = await inRoom(); ok('עומדים על הגג האמיתי', up && s.p.y > 30 && !s.b, JSON.stringify(s));
    await page.evaluate(() => T.step(60)); if (!k) await shot(page, 'roof_arrive');
    await page.keyboard.press('KeyF'); await page.evaluate(() => T.step(10)); await page.waitForTimeout(500);
    await choose(k ? 2 : 1);
    const dn = await wait(page, () => C.rooms().building() === 'hospital' && !C.decks().active()); const d = await inRoom(); ok(k ? 'יורדים לקומה 1' : 'יורדים אל האולם', dn && d.r === (k ? 'lifts1' : 'lifts'), JSON.stringify(d));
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
if (on('shots')) {
  const { page, errors } = await boot(15);
  const VIEWS = {
    roof_city: { deck: 1, spot: 'view' }, roof_back: { deck: 1, at: [2586, 1303, 2.0] },
    north: { cam: [2662, 12, 1200, 2645, 14, 1290, 62] }, west: { cam: [2520, 22, 1300, 2600, 15, 1310, 62] }, south: { cam: [2640, 22, 1430, 2640, 14, 1330, 62] }, east: { cam: [2760, 20, 1330, 2680, 14, 1310, 62] },
    air: { cam: [2500, 110, 1190, 2640, 8, 1305, 55] }, entry: { cam: [2668, 1.8, 1243, 2655, 5, 1280, 65], rel: 1 },
    er: { cam: [2645, 1.8, 1246, 2632, 4, 1280, 65], rel: 1 },
  };
  const only = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), tods = argv.includes('--night') ? [22] : argv.includes('--day') ? [15] : [15, 22];
  for (const tod of tods) {
    await page.evaluate((t) => { T.api('core') && T.api('core').setTime ? T.api('core').setTime(t) : 0; if (T.engine && T.engine.clock) T.engine.clock.tod = t; P.teleport(2668, 1247, Math.PI); T.stepOnly(200); }, tod);
    for (const [n, v] of Object.entries(VIEWS)) {
      if (only.length && !only.includes(n)) continue;
      await page.evaluate((v) => { const R = T.api('render'), D = C.decks(); D.close(); if (v.deck) { R.setCameraOverride(null); D.open('hospital_roof', v.at ? { at: { x: v.at[0], z: v.at[1], heading: v.at[2] } } : { spot: v.spot }); T.step(90); return; } const c = [...v.cam], H = T.api('world').heightAt; if (v.rel) { const g = H(c[0], c[2]); c[1] += g; c[4] += g; } else { const g = 6; c[1] += H(2640, 1262) - 6 + g * 0; } R.setCameraOverride({ x: c[0], y: c[1], z: c[2], lx: c[3], ly: c[4], lz: c[5], fov: c[6] }); T.step(20); }, v);
      await shot(page, `${n}_${tod > 18 ? 'night' : 'day'}_${Q}`);
    }
  }
  console.log(SHOTS, errors.slice(0, 3)); await page.close();
}
await S.close(); finish();

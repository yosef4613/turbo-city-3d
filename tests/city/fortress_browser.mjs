// חלק הדפדפן של tests/city/fortress.mjs (מגדל השעון והמבצר) — לא מריצים לבד.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

export default async function run({ ok, ONLY, SHOTS, ROOT, arg }) {
  const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (q) => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /מגדל השעון|המבצר/.test(m.text()))) errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&${q}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    await page.evaluate((lq) => { const T = window.__TC3D; T.settings.set('quality', lq); T.step(5); const P = T.api('player'); if (P.mode() === 'drive') { P.exit(); T.step(120); } }, arg('--q', 'low'));
    return page;
  };
  try {
    const page = await open('tod=13');
    if (ONLY !== 'fort') {
      const a = await page.evaluate(async () => {
        const T = window.__TC3D, C = T.api('city'), ct = C.clocktower(), P = T.api('player'), W = T.api('world');
        const o = { has: !!ct, lm: String(T.state().city.landmarks), contract: T.contract() };
        if (!ct) return o;
        const i0 = ct.info(); o.far = i0.inside; o.poi = W.poi('clock_tower');
        const sq = W.poi('city_square'); o.square = C.collidersNear(sq.x, sq.z, 8).some((b) => b.id === 'vol:clocktower');
        P.teleport(i0.door.x, i0.door.z, i0.door.heading); T.step(2);
        for (let k = 0; k < 400 && ct.info().inside !== 'ready'; k++) { await new Promise((r) => setTimeout(r, 25)); T.step(30); }
        o.near = ct.info().inside; o.tris = ct.inside() ? Math.round(ct.inside().tris) : 0;
        // המחוגים
        o.hands = [3, 9.5, 13.25, 23.75].map((h) => { T.setTime(h); T.step(1); const g = ct.angles(), tod = (T.state().tod - (ct.late ? ct.late() : 0) / 60 + 24) % 24; return { m: Math.abs(g.m - (tod % 1) * Math.PI * 2), h: Math.abs(g.h - ((tod % 12) / 12) * Math.PI * 2) }; });
        // הצלצול בשעה עגולה
        const LT = (ct.late ? ct.late() : 0) / 60; T.setTime(11.5 + LT); T.step(30); T.setTime(11.99 + LT); const c0 = ct.info().chimes; T.step(90); o.chime = ct.info().chimes - c0;
        { const M = T.api('missions'), was = M.active; M.active = () => ({ id: 'm29', index: 0 }); T.setTime(19.5 + LT); T.step(30); const c1 = ct.info().chimes; T.setTime(19.99 + LT); T.step(90); o.quiet = ct.info().chimes - c1; M.active = was; }
        // הליכה אמיתית פנימה, עם המקש
        const go = (h, n) => { const p = P.position(); P.teleport(p.x, p.z, h, p.y); T.input.hold('up'); T.step(n); T.input.clear(); T.step(5); return P.position(); };
        o.inside = go(i0.door.heading, 130); o.floor = i0.floor;
        // חדר המנגנון: הגלגלים זזים והשיניים תואמות
        const m = ct.local(2.2, 0); P.teleport(m.x, m.z, i0.door.heading, i0.mech); T.setTime(13.1); T.step(3); const g1 = ct.inside().angles(); T.step(60); const g2 = ct.inside().angles(), y = P.position().y;
        o.gear = { y: y - i0.mech, d1: g2.g1 - g1.g1, d2: g2.g2 - g1.g2, d3: g2.g3 - g1.g3, esc: g2.esc - g1.esc };
        { const q = ct.local(1.6, -2.4); P.teleport(q.x, q.z, i0.door.heading + Math.PI, i0.mech); T.step(40); } const cam = T.api('render').camera().position, L = (x, z) => [(x - i0.x) * 0.99827 + (z - i0.z) * -0.0588, -(x - i0.x) * -0.0588 + (z - i0.z) * 0.99827]; const cl = L(cam.x, cam.z); o.cam = Math.max(Math.abs(cl[0]), Math.abs(cl[1]));
        P.teleport(sq.x + 400, sq.z + 300, 0); T.step(60); o.left = ct.info().inside;
        o.map = T.api('ui') && T.state().ui && T.state().ui.map ? T.state().ui.map.clock : null;
        return o;
      });
      ok('דפדפן · מגדל: נבנה בלי שגיאה, החוזה שלם', a.has && a.lm.includes('clocktower') && !a.lm.includes('!clocktower') && !Object.keys(a.contract).length);
      ok('דפדפן · מגדל: הפנים לא נטענים מרחוק, נטענים ליד הדלת, ומשתחררים כשמתרחקים', a.far === 'none' && a.near === 'ready' && a.left === 'none', `${a.far} → ${a.near} (${a.tris} משולשים) → ${a.left}`);
      ok('דפדפן · מגדל: המחוגים מראים את שעת המשחק', a.hands && a.hands.every((h) => h.m < 0.02 && h.h < 0.02), JSON.stringify(a.hands));
      ok('דפדפן · מגדל: צלצול אחד בשעה עגולה, ושקט בזמן הטקס (m29)', a.chime === 1 && a.quiet === 0, `${a.chime} / ${a.quiet}`);
      ok('דפדפן · מגדל: נכנסים בהליכה', a.inside && Math.abs(a.inside.y - a.floor) < 0.1, JSON.stringify(a.inside));
      ok('דפדפן · מגדל: הגלגלים מסתובבים ביחס הנכון, זה נגד זה', a.gear && Math.abs(a.gear.y) < 0.1 && a.gear.d2 > 0.05 && Math.abs(a.gear.d1 + a.gear.d2 * (0.25 / 0.95)) < 1e-6 && Math.abs(a.gear.d3 + a.gear.d2 * 2) < 1e-6 && a.gear.esc > 0, JSON.stringify(a.gear));
      ok('דפדפן · מגדל: המצלמה נשארת בתוך החדר', a.cam < 3.4, a.cam && a.cam.toFixed(2));
      ok('דפדפן · מגדל: נקודה במפה; הנקודה city_square פנויה', !!a.poi && !a.square);
    }
    if (ONLY !== 'tower') {
      const f = await page.evaluate(async () => {
        const T = window.__TC3D, C = T.api('city'), ft = C.fortress(), P = T.api('player'), W = T.api('world'), M = T.api('missions'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const o = { has: !!ft, lm: String(T.state().city.landmarks), pois: ['fortress', 'fortress_top'].map((k) => !!W.poi(k)) };
        const L = C.cablecar().stations().top; o.fromCable = Math.hypot(L.x - ft.info().x, L.z - ft.info().z);
        o.cars = [[0, 48], [-84, 0], [30, -60]].map(([a, b]) => { const p = ft.local(a, b); return C.collidersNear(p.x, p.z, 6).some((q) => String(q.id).startsWith('vol:fortress')); });
        o.before = ft.info().near;
        const g = ft.spot('plaza'); P.teleport(g.x, g.z, ft.heading(1, 0), g.y); T.step(5);
        for (let k = 0; k < 400 && ft.info().near !== 'ready'; k++) { await wait(20); T.step(20); }
        o.near = ft.info().near; o.tris = ft.info().tris; T.step(60); o.y = P.position().y;
        const N = ft.near(); o.npcs = N.npcs(); o.people = N.people(); o.signs = N.signs;
        // קריאות הציור של המבצר עצמו מראש ההר, במבט אל העיר ואל הגבעות
        o.calls = [[1950, 40, 1650], [3900, 120, 1150]].map(([lx, ly, lz]) => { const R = T.api('render'); R.setCameraOverride({ x: 3448, y: 214, z: 452, lx, ly, lz, fov: 60 }); T.step(3); T.render(); let c = 0; N.group.traverse((m) => { if (m.isMesh && m.visible) c++; }); R.setCameraOverride(null); return c; });
        // הבור: מצויר כשיורדים אליו
        const c = ft.spot('cistern'); P.teleport(c.x, c.z, 0, c.y); T.step(30); o.cy = P.position().y; const cam = T.api('render').camera().position; o.camIn = cam.y < 206 && cam.y > 192;
        // המשימה: מתחילים ב-F ליד ד"ר אלקנה, ומבצעים את כל השלבים במקומות עצמם
        const tap = (x, z, y) => { P.teleport(x, z, 0, y); T.step(4); T.input.tap('action'); T.step(6); };
        const money0 = T.api('economy').money(); const pl = N.mission.places(); o.steps = [];
        const act = () => { const a = M.active(); return a ? a.id + ':' + a.index : null; };
        tap(pl.man.x, pl.man.z, pl.man.y); for (let i = 0; i < 40 && (!M.active() || M.active().intro); i++) { T.step(60); T.input.tap('action'); } o.steps.push(act());
        for (const [k, dy] of [['lamp0', 0], ['lamp1', 0], ['jar0', 0], ['man', 0]]) { const q = pl[k];
          if (k === 'lamp1') { P.teleport(q.x, q.z, 0, 210); T.step(4); T.input.tap('action'); T.step(6); o.above = act(); } // מעל הבור, על הרמה — לא נחשב
          for (let i = 0; i < 6; i++) { const b = act(); tap(q.x, q.z, q.y + dy); T.step(30); if (act() !== b) break; }
          if (k === 'lamp0') { const e = N.props.lamp.at, p = P.position(); o.carried = Math.hypot(e.x - p.x, e.z - p.z) < 0.8; }
          o.steps.push(act()); }
        T.step(120); o.done = M.isDone('side_fort'); o.money = T.api('economy').money() - money0;
        { const e = N.props.jar.at; o.jar = [Math.abs(e.x - pl.jar1.x) < 0.01, Math.abs(e.y - pl.jar1.y) < 0.01]; }
        P.teleport(g.x - 900, g.z + 700, 0); T.step(120); o.left = ft.info().near;
        return o;
      });
      ok('דפדפן · מבצר: נבנה, שתי נקודות במפה, 60–260 מ\' מתחנת הרכבל', f.has && f.lm.includes('fortress') && !f.lm.includes('!fortress') && f.pois.every(Boolean) && f.fromCable > 60 && f.fromCable < 260, `${Math.round(f.fromCable)} מ'`);
      ok('דפדפן · מבצר: רכבים נעצרים בצוק ובמדרון', f.cars.every(Boolean), JSON.stringify(f.cars));
      ok('דפדפן · מבצר: הגרסה הקרובה נטענת רק מקרוב ומשתחררת', f.before === 'none' && f.near === 'ready' && f.left === 'none', `${f.before} → ${f.near} → ${f.left} · ${JSON.stringify(f.tris)}`);
      ok('דפדפן · מבצר: תקציב משולשים (רחוק ≤4.5 אלף, קרוב ≤30 אלף)', f.tris.rock + f.tris.far <= 4500 && f.tris.near <= 30000);
      ok('דפדפן · מבצר: עומדים על הרמה, ולמטה בבור (והמצלמה בפנים)', Math.abs(f.y - 210) < 0.1 && Math.abs(f.cy - 192) < 0.1 && f.camIn, `${f.y} / ${f.cy}`);
      ok('דפדפן · מבצר: מדריך, ארכיאולוג, מטיילים ושלטים', f.npcs && f.people.shown >= 6 && f.signs >= 7, JSON.stringify(f.people));
      ok('דפדפן · מבצר: לכל היותר 3 קריאות ציור במבט מראש ההר', f.calls.every((c) => c <= 3), JSON.stringify(f.calls));
      ok('דפדפן · משימת הצד: כל השלבים, במקום ובמפלס הנכון', f.steps.join(' ') === 'side_fort:0 side_fort:1 side_fort:2 side_fort:3 ' && f.above === 'side_fort:1' && f.carried, JSON.stringify([f.steps, f.above, f.carried]));
      ok('דפדפן · משימת הצד: הושלמה, ₪900, והכד על השולחן', f.done && f.money === 900 && f.jar.every(Boolean), JSON.stringify([f.done, f.money, f.jar]));
    }
    ok('דפדפן: בלי שגיאות ואזהרות', errs.length === 0, errs.slice(0, 3).join(' | '));
    void SHOTS; void fs;
  } finally { await browser.close(); await server.close(); }
}

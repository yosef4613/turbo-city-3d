#!/usr/bin/env node
// בדיקת מערכת העולם (world): Playwright על dist (צריך npm run build קודם).
// heightAt זהה למחולל (1000 נקודות) · מהירות heightAt · השאלות (מים, רובע, משטח, כביש קרוב, אזור) ·
// תקציב הציור של השטח+מים+צמחייה (≤ 120 קריאות, ≤ 700 אלף משולשים; ב-low ‏≤ 20 / ≤ 130 אלף) · ‏player_home ובלי צמחייה
// במגרש הבית וברחבת שדה התעופה · גיבוי בכוח וכשל בריצה · בלי שגיאות קונסול.
// שימוש: node tests/world/world.mjs [--shots <dir>]
import { addNorth } from '../../src/shared/north.js';
import { addEdge } from '../../src/shared/world_edge.js';
import { addHospitalTrees } from '../../src/shared/hospital_grounds.js';
import { worldAt } from '../../tools/bake_world.mjs';
import '../../src/shared/terrain.js';
import { palmPlan } from '../../src/shared/palm.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { heightAt, isWater } from '../../src/shared/terrain.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const shotsDir = argv.includes('--shots') ? path.resolve(argv[argv.indexOf('--shots') + 1]) : null;
if (shotsDir && shotsDir.startsWith(ROOT + path.sep)) throw new Error('הצילומים חייבים להיות מחוץ למאגר');
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// המהירות של heightAt: נמדדת ב-node לפני שהדפדפן עולה (אותה פונקציה בדיוק — src/shared/terrain.js), ובדפדפן לידיעה
let sN = 0;
for (let i = 0; i < 2000; i++) sN += heightAt(i, i);
// הטוב מבין 7 סבבים — המכונה המשותפת עמוסה, והמספר הרלוונטי הוא העלות של הפונקציה עצמה
let usNode = Infinity;
for (let r = 0; r < 7; r++) {
  const tN = performance.now();
  for (let i = 0; i < 50000; i++) sN += heightAt(((i + r * 7919) * 37.7) % 4000, ((i + r * 7919) * 91.3) % 4000);
  usNode = Math.min(usNode, ((performance.now() - tN) / 50000) * 1000);
}

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });
  return { page, errors };
}

try {
  {
    const { page, errors } = await open('?test&tod=12');
    const st = await page.evaluate(() => ({ s: window.__TC3D.statuses(), c: window.__TC3D.contract(), w: window.__TC3D.state().world }));
    ok('world עולה במצב ok', st.s.world === 'ok', st.s.world);
    ok('החוזה של world מלא', !st.c.world, JSON.stringify(st.c.world || []));
    // (r2-roads-clean) 11,119: 94 עצים עמדו על אספלט של צמתים — 85 זזו אחורה למדרכה, 9 בלי מקום פנוי הוסרו (worldgen/clearprops.mjs)
    // (r3-skytower) 11,111: ‏+25 דקלים בטיילות של אגם מגדל הרקיע, ‏−33 עצים מתחת לכיפת המוזיאון, לגלגל ולתאומים (tools/worldgen/skytower.mjs)
    // (r3-terminal-landside) +51: דקלים ועצי זית בחזית הטרמינל, בחניון ובהשכרה (worldgen/apply_landside.mjs)
    // (r3-rail) ‏100 עצים פונו מהמסילה — 97 מרצועת הלולאה (על הקרקע, מתחת לסיפון ובתחנות) ו-3 מרצועת רכבת המשא (tools/worldgen/rail.mjs)
    // (r4-island) + הדקלים של אי הדקל, שנוספים בקוד (shared/palm.js → addPalm); (r4-bridges) ‏−2 שעמדו על שדרת המגדלים (shared/bigbridges.js)
    // (r4-synagogue) ‏+38: עצי הגן של בית הכנסת הגדול, פחות עצים שעמדו במגרש ומול הרחבה (city/synagogue/layout.js → applySite)
    // (r7-dealer) ‏−1 במגרש סוכנות הרכב · (r8-shuls) ‏+11: עצי החצרות של בתי הכנסת בשכונות והישיבה, פחות מה שעמד שם (shared/shuls.js)
    // היער של הצפון (r8-north) נוסף בטעינה
    const nw = addNorth({ roads: { nodes: [{ id: 0, x: 2100, z: 80, kind: 'end' }], edges: [] }, props: { trees: [] } }), north = nw.props.trees.length;
    const fw = worldAt(path.join(ROOT, 'data')), full = fw.props.trees.length, edged = addEdge(addHospitalTrees(fw), isWater).props.trees.length; // (r8-north) הקצוות: יער במקום העצים הבודדים שהיו שם
    ok('world.json נטען (11,060 עצים + דקלי האי − 2 של שדרת המגדלים + 38 של בית הכנסת הגדול + 11 סביב הקניון − 1 + 11 − 1 מול האקווריום − 2 בשטח של מגרש היבוא ובכניסה אליו − 8 בחניוני המשאיות והאוטובוסים + היער של הצפון)', st.w.hasData && full === 11096 + 11 - 1 + 11 - 1 - 2 - 8 + palmPlan().trees.length + north && st.w.trees === edged && edged > full + 3000, `עצים ${full}, ועם חגורת היער בקצות העולם ${st.w.trees}/${edged}, מקומות ${st.w.pois}`);

    // heightAt זהה למחולל — 1000 נקודות (כולל מחוץ למפה)
    let seed = 12345;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pts = Array.from({ length: 1000 }, () => [-300 + rnd() * 4600, -300 + rnd() * 4600]);
    const got = await page.evaluate((p) => p.map(([x, z]) => [window.__TC3D.api('world').heightAt(x, z), window.__TC3D.api('world').isWater(x, z)]), pts);
    let bad = 0, badW = 0, exact = 0, maxD = 0;
    pts.forEach(([x, z], i) => {
      const d = Math.abs(got[i][0] - heightAt(x, z));
      if (d === 0) exact++;
      if (d > maxD) maxD = d;
      if (d > 1e-9) bad++;
      if (got[i][1] !== isWater(x, z)) badW++;
    });
    // אותו קוד בדיוק; הפרש של ביט אחרון אפשרי בין מנועי JS (Math.exp/pow) — סובלנות 1e-9 מ'
    ok('heightAt זהה למחולל ב-1000 נקודות', bad === 0, `זהות מלאה ב-${exact}/1000, הפרש מרבי ${maxD.toExponential(1)} מ'`);
    ok('isWater זהה למחולל', badW === 0, `שונות: ${badW}`);
    const perf = await page.evaluate(() => {
      const W = window.__TC3D.api('world');
      const h = W.heightAt; // ישירות (בלי הפרוקסי) — העלות של הפונקציה עצמה
      let s = 0, best = Infinity; const N = 50000;
      for (let i = 0; i < 2000; i++) s += h(i, i);
      for (let r = 0; r < 7; r++) {
        const t0 = performance.now();
        for (let i = 0; i < N; i++) s += h(((i + r * 7919) * 37.7) % 4000, ((i + r * 7919) * 91.3) % 4000);
        best = Math.min(best, ((performance.now() - t0) / N) * 1000);
      }
      return { us: best, s };
    });
    ok('heightAt ≤ 2 מיקרו־שניות (עם סובלנות לעומס המכונה)', Math.min(usNode, perf.us) <= 3, `node ${usNode.toFixed(2)} µs, דפדפן ${perf.us.toFixed(2)} µs`);

    const q = await page.evaluate(() => {
      const W = window.__TC3D.api('world');
      const P = (id) => W.poi(id);
      const sq = P('city_square'), wreck = P('shipwreck_site'), isl = P('island_harbor'), beach = P('beach'), look = P('hills_lookout');
      const sp = W.spawn();
      const surf = {};
      for (let i = 0; i < 400; i++) { const s = W.surfaceAt(50 + (i % 20) * 200, 50 + Math.floor(i / 20) * 200); surf[s] = (surf[s] || 0) + 1; }
      return {
        sqWater: W.isWater(sq.x, sq.z), wreckWater: W.isWater(wreck.x, wreck.z),
        dSq: W.district(sq.x, sq.z), dIsl: W.district(isl.x, isl.z), dLook: W.districtAt(look.x, look.z),
        road: W.nearestRoad(sp.x, sp.z, 60), surf, beachSurf: W.surfaceAt(beach.x - 20, beach.z),
        query: W.query(sq.x, sq.z, 80), n: W.normalAt(look.x, look.z), size: W.size(), wl: W.waterLevel(),
        rg: W.raycastGround(sq.x, sq.z), h: W.heightAt(sq.x, sq.z),
      };
    });
    ok('מים: האונייה במים, כיכר העיר ביבשה', q.wreckWater && !q.sqWater);
    ok('רובע: כיכר העיר במרכז העסקים, נמל הדייגים באי, התצפית בגבעות', q.dSq && q.dSq.id === 'downtown' && q.dIsl && q.dIsl.id === 'island' && q.dLook && q.dLook.id === 'hills', `${q.dSq && q.dSq.id} / ${q.dIsl && q.dIsl.id} / ${q.dLook && q.dLook.id}`);
    ok('nearestRoad ליד נקודת ההתחלה', q.road && q.road.dist < 30 && q.road.edgeId !== undefined, q.road ? `קשת ${q.road.edgeId}, ${q.road.dist} מ'` : 'אין');
    ok('surfaceAt: מים, דשא, חול וסלע במפה', q.surf.water > 0 && q.surf.grass > 0 && (q.surf.sand > 0 || q.beachSurf === 'sand'), JSON.stringify(q.surf) + ' חוף: ' + q.beachSurf);
    ok('query: רובע, משטח, שטחים ומקומות באזור', q.query && q.query.district && q.query.pois.some((p) => p.id === 'city_square'), `${q.query.surface}, שטחים: ${q.query.areas.map((a) => a.id).join(',')}, עצים: ${q.query.trees}`);
    ok('normalAt/size/waterLevel/raycastGround', q.n.y > 0.5 && q.size[0] === 4000 && q.wl === 0 && Math.abs(q.rg - q.h) < 1e-9);

    // סבב 4: ‏player_home (מ-home) ברשימת המקומות של world; בלי עצים במגרש הבית וברחבת שדה התעופה של city
    const hk = await page.evaluate(() => {
      const T = window.__TC3D, W = T.api('world'), H = T.api('home');
      T.step(1);
      const hp = W.poi('player_home'), hi = H && H.info ? H.info() : null, t = W.poi('airport_terminal');
      return {
        hp, hi: !!hi, n: W.pois().length,
        homeTrees: hi ? W.query(hi.x, hi.z, 14).trees : -1,
        apronTrees: t ? W.query(t.x, t.z + 70, 25).trees : -1,
        removed: T.state().world.treesRemoved,
      };
    });
    ok('player_home ב-world.pois · בלי עצים במגרש הבית וברחבה', hk.hp && hk.hp.id === 'player_home' && Number.isFinite(hk.hp.x) && hk.homeTrees === 0 && hk.apronTrees === 0,
      `מקומות ${hk.n}, עצים: בית ${hk.homeTrees}, רחבה ${hk.apronTrees}, הוסרו ${hk.removed}`);

    // תקציב הציור: רק השטח, המים והצמחייה (שאר המערכות מוסתרות), בנקודות הצילום של העולם + מבט נמוך בפארק
    const views = [
      ['s2', { poi: 'promenade', d: [40, 7, -30] }, { poi: 'promenade', d: [-300, 0, 40] }, 60],
      ['s4', { poi: 'hills_lookout', d: [0, 14, 0] }, { poi: 'city_square', d: [0, 0, 0] }, 50],
      ['s5', { poi: 'marina', d: [-40, 14, -20] }, { poi: 'lighthouse', d: [0, 18, 0] }, 50],
      ['park', { poi: 'city_square', d: [250, 2, 260] }, { poi: 'city_square', d: [500, 0, 500] }, 65],
      ['aerial', { poi: 'city_square', d: [-1200, 700, 1200] }, { poi: 'city_square', d: [0, 0, 0] }, 55],
    ];
    for (const [name, a, b, fov] of views) {
      const r = await page.evaluate(({ a, b, fov }) => {
        const T = window.__TC3D, W = T.api('world'), R = T.api('render');
        for (const o of R.scene().children) o.visible = !!(o.name === 'world' || o.isLight);
        const P = (s) => { const p = W.poi(s.poi); const x = p.x + s.d[0], z = p.z + s.d[2]; return { x, y: W.heightAt(x, z) + s.d[1], z }; };
        const A = P(a), B = P(b);
        R.setCameraOverride({ x: A.x, y: A.y, z: A.z, lx: B.x, ly: B.y, lz: B.z, fov });
        T.step(2);
        T.render();
        return { stats: R.stats(), w: T.state().world, q: R.quality() };
      }, { a, b, fov });
      // ב-low (ברירת המחדל על HD 620, סבב 4): התקציב של world עצמו — ≤ 20 קריאות, ≤ 130 אלף משולשים (כולל מעבר הצל)
      const [maxC, maxT] = r.q === 'low' ? [20, 130000] : [120, 700000];
      ok(`תקציב ציור (${name}, ${r.q}): ≤ ${maxC} קריאות, ≤ ${maxT / 1000} אלף משולשים`, r.stats.calls <= maxC && r.stats.triangles <= maxT, `${r.stats.calls} קריאות, ${Math.round(r.stats.triangles / 1000)} אלף משולשים; אריחים ${r.w.tiles.join('/')}, עצים ${r.w.treesNear}/${r.w.treesMid}/${r.w.treesFar}, שיחים ${r.w.shrubs}, דשא ${r.w.grass}`);
      if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `world_${name}.png`), timeout: 180000 });
    }
    ok('אין שגיאות בקונסול', errors.length === 0, errors[0] || '');
    await page.close();
  }
  {
    // כל השאר בגיבוי — world עדיין עובד
    const others = ['core', 'render', 'city', 'vehicles', 'player', 'traffic', 'economy', 'missions', 'police', 'audio', 'ui'];
    const { page, errors } = await open('?test&fallback=' + others.join(','));
    const s = await page.evaluate(() => { window.__TC3D.step(30); return { st: window.__TC3D.statuses(), w: window.__TC3D.state().world }; });
    ok('world עובד כשכל השאר בגיבוי', s.st.world === 'ok' && s.w.tiles.reduce((a, b) => a + b, 0) === 72 /* 64 אריחי העיר ו-8 של הצפון */, JSON.stringify(s.w.tiles));
    ok('אין שגיאות בקונסול (כל השאר בגיבוי)', errors.length === 0, errors[0] || '');
    await page.close();
  }
  {
    // כשל בריצה → גיבוי, והמשחק ממשיך
    const { page, errors } = await open('?test&failrun=world');
    const s = await page.evaluate(() => { window.__TC3D.step(60); return { st: window.__TC3D.statuses(), h: window.__TC3D.api('world').heightAt(2000, 2000), tick: window.__TC3D.state().tick }; });
    ok('?failrun=world → גיבוי, המשחק ממשיך', s.st.world === 'fallback' && s.tick >= 60, `${s.st.world}, צעד ${s.tick}`);
    ok('אין שגיאות בקונסול (failrun)', errors.length === 0, errors[0] || '');
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\nworld: ${results.length - failed.length}/${results.length} עברו`);
process.exit(failed.length ? 1 : 0);

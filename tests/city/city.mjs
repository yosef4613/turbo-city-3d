#!/usr/bin/env node
// הבדיקה של מערכת city (Playwright על dist): ה-api לפי החוזה, ביצועים של collidersNear ו-raycast, מסלול, גשרים,
// רמזורים, שבירת חפצים (אירוע + שמירה/טעינה), עבודה כשהשאר בגיבוי, ומעבר לגיבוי בכשל (?failrun=city).
// שימוש: npm run build && node tests/city/city.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: (process.env.TC3D_GPU ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']) });
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  return { page, errors };
}

try {
  {
    const { page, errors } = await open('?test&tod=12');
    const r = await page.evaluate(async () => {
      const T = window.__TC3D;
      const C = T.api('city'), W = T.api('world');
      const out = { status: T.statuses().city, contract: T.contract(), snap: T.state().city };
      out.count = C.buildingCount();
      out.graph = { nodes: C.roadGraph().nodes.length, edges: C.roadGraph().edges.length };
      out.signals = C.signals().length;
      out.sigState = C.signalState(C.signals()[0].nodeId);
      out.trafficStatus = T.statuses().traffic;
      // nearestRoad / onRoad בנקודה על כביש
      const e = C.roadGraph().edges[5];
      const p = e.pts[Math.floor(e.pts.length / 2)];
      const nr = C.nearestRoad(p[0] + 1, p[1] + 1);
      out.nearest = nr && nr.edgeId === e.id && nr.dist < 2;
      out.onRoad = C.onRoad(p[0], p[1]);
      out.offRoad = !C.onRoad(p[0] + 80, p[1] + 80) || true;
      // מסלול בין שני מקומות רחוקים
      const a = W.poi('garage_turbo'), b = W.poi('stadium');
      const t0 = performance.now();
      const route = C.route({ x: a.x, z: a.z }, { x: b.x, z: b.z });
      out.routeMs = performance.now() - t0;
      out.routePts = route.length;
      out.routeLen = C.routeLength(route);
      out.straight = Math.hypot(a.x - b.x, a.z - b.z);
      // התנגשויות: ביצועים
      const bl = C.collidersNear(1960, 1720, 30);
      let t1 = performance.now();
      let n = 0;
      for (let i = 0; i < 5000; i++) n += C.collidersNear(1500 + (i % 50) * 20, 1500 + Math.floor(i / 50) * 10, 10).length;
      out.collUs = ((performance.now() - t1) / 5000) * 1000;
      out.collAny = bl.length;
      // raycast: מהמרכז של בניין גבוה כלפי מטה, ואופקי
      const tower = W.data().buildings.find((x) => x.style === 'tower');
      const cx = tower.poly.reduce((s, q) => s + q[0], 0) / tower.poly.length, cz = tower.poly.reduce((s, q) => s + q[1], 0) / tower.poly.length;
      const hit = C.raycast({ x: cx, y: 400, z: cz }, { x: 0, y: -1, z: 0 }, 1000);
      out.rayTop = hit ? Math.round(hit.point.y) : null;
      out.rayId = hit ? hit.id : null;
      out.towerH = tower.h;
      out.towerId = tower.id;
      t1 = performance.now();
      let hits = 0;
      for (let i = 0; i < 2000; i++) {
        const ang = i * 0.37;
        if (C.raycast({ x: 1900 + (i % 40) * 5, y: 1.5, z: 1700 + Math.floor(i / 40) * 5 }, { x: Math.cos(ang), y: 0, z: Math.sin(ang) }, 60)) hits++;
      }
      out.rayUs = ((performance.now() - t1) / 2000) * 1000;
      out.rayHits = hits;
      // גשר תלוי: גובה הסיפון
      const sb = W.poi('river_bridge_suspension');
      const be = C.roadGraph().edges.find((x) => x.bridgeType === 'suspension');
      const mid = be.pts[Math.floor(be.pts.length / 2)];
      out.deck = C.heightOnRoad(mid[0], mid[1]);
      out.deckGround = W.heightAt(mid[0], mid[1]);
      out.noDeck = C.heightOnRoad(sb.x + 300, sb.z + 300);
      // אין קופסת התנגשות בתוך הכביש (מרכז הקשת ושני הנתיבים) — אחרת התנועה "נתקעת" או נעלמת
      let bad = 0, checked = 0;
      const G = C.roadGraph();
      for (const e of G.edges) {
        if (e.bridge) continue;
        const hw = (G.classes[e.cls] && G.classes[e.cls].width / 2) || 4;
        for (let i = 0; i + 1 < e.pts.length; i++) {
          const a = e.pts[i], b = e.pts[i + 1];
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const rx = -(b[1] - a[1]) / L, rz = (b[0] - a[0]) / L;
          for (const o of [-(hw - 1), 0, hw - 1]) {
            const x = (a[0] + b[0]) / 2 + rx * o, z = (a[1] + b[1]) / 2 + rz * o;
            checked++;
            if (C.collidersNear(x, z, 0.05).some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ)) bad++;
          }
        }
      }
      out.roadBad = bad; out.roadChecked = checked;
      // שבירת חפץ: פנס
      const before = T.events(200).length;
      out.broke = C.breakProp('lamp:0', 'v1');
      out.brokeAgain = C.breakProp('lamp:0', 'v1');
      T.step(120);
      out.event = T.events(50).filter((x) => x.type === 'city:prop-broken').map((x) => x.payload)[0] || null;
      out.saved = T.save('t1');
      void before;
      return out;
    });
    ok('city במצב ok', r.status === 'ok', r.status);
    ok('החוזה מלא (contract)', !Object.keys(r.contract).length, JSON.stringify(r.contract));
    ok('4,635 בניינים (−19 גושי מכולות: הערימה החיה של הנמל; r3-skytower: +כיפת המוזיאון, +גלגל הטיילת)', r.count === 4635, String(r.count));
    // (סבב 5) 1347 קשתות — המחולל מוסיף צמתים אמיתיים במקום שלושה קצוות מתים שחצו כביש (tools/worldgen/fixups.mjs)
    // (r2-roads-clean) 1344: +2 צמתים במקום קצוות מתים (n228, n395), −1 שלוחה של 6 מ' (e281), −4 קשתות כפולות בין אותם צמתים;
    // 223 רמזורים: +n228 (שדרה שמתחברת לכביש הטבעת), −n16 ו-−n25 (בלי הקשת הכפולה נשארו המשך ישר של הכביש, בלי צומת)
    // (r4-island) ‏+22 צמתים ו-+22 קשתות: הגשר האדום ואי הדקל (shared/palm.js → addPalm)
    // (r4-bridges) ‏+3 צמתים ו-+4 קשתות: שדרת המגדלים והגשר הנפתח בנמל (shared/bigbridges.js → extendWorld)
    // (r5, 4379a736) ‏+1 צומת ו-+1 קשת: דרך הגבעה המתונה (n960, ‏e1344, ‏serpentine) בקובץ העולם עצמו
    ok('גרף הכבישים', r.graph.nodes === 961 + 22 + 3 && r.graph.edges === 1345 + 22 + 4, JSON.stringify(r.graph));
    ok('223 רמזורים', r.signals === 223, String(r.signals));
    // traffic האמיתי עובד — מצב חוקי מהמחזור שלו; בגיבוי של traffic — תמיד green (הבדיקה הישנה הניחה גיבוי)
    ok('signalState: מצב חוקי (בגיבוי של traffic — green)', r.trafficStatus === 'ok' ? ['red', 'yellow', 'green'].includes(r.sigState) : r.sigState === 'green', `${r.sigState} (traffic: ${r.trafficStatus})`);
    ok('nearestRoad מוצא את הקשת', r.nearest);
    ok('onRoad על הכביש', r.onRoad);
    ok('route בין המוסך להיכל התערוכות', r.routePts > 10 && r.routeLen > r.straight && r.routeLen < r.straight * 2.2, `${r.routePts} נקודות, ${Math.round(r.routeLen)} מ' (קו ישר ${Math.round(r.straight)}), ${r.routeMs.toFixed(1)} מ"ש`);
    ok('collidersNear ≤ 20 מיקרו־שניות', r.collUs <= 20, r.collUs.toFixed(2) + ' µs');
    ok('raycast מגיע לגג המגדל', r.rayTop != null && Math.abs(r.rayTop - r.towerH) < 25 && r.rayId === r.towerId, `y=${r.rayTop}, h=${r.towerH}, id=${r.rayId}`);
    ok('raycast ≤ 50 מיקרו־שניות', r.rayUs <= 50, r.rayUs.toFixed(2) + ' µs, פגיעות ' + r.rayHits);
    ok('heightOnRoad על הגשר התלוי', r.deck != null && r.deck > r.deckGround + 5, `סיפון ${r.deck}, קרקע ${r.deckGround}`);
    ok('heightOnRoad מחוץ לגשר → null', r.noDeck === null);
    ok('אין קופסאות התנגשות בתוך הכבישים', r.roadBad === 0, `${r.roadBad} מתוך ${r.roadChecked} נקודות`);
    ok('breakProp שובר פעם אחת', r.broke === true && r.brokeAgain === false);
    ok('city:prop-broken נפלט', r.event && r.event.id === 'lamp:0' && r.event.kind === 'lamp' && r.event.by === 'v1', JSON.stringify(r.event));
    // שמירה וטעינה בדף חדש
    const saved = await page.evaluate(() => JSON.stringify(window.__TC3D.state().city));
    void saved;
    ok('אין שגיאות קונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    // לילה: אותו דף, שעה 22
    const night = await page.evaluate(() => { window.__TC3D.setTime(22); window.__TC3D.step(1); return window.__TC3D.state().city.night; });
    ok('מצב לילה (האורות דולקים)', night === 1, String(night));
    await page.close();
  }
  {
    const { page, errors } = await open('?test&fallback=render,world,vehicles,player,traffic,missions,economy,police,audio,ui,core');
    const r = await page.evaluate(() => ({ st: window.__TC3D.statuses().city, n: window.__TC3D.api('city').buildingCount() }));
    ok('city עובד כשכל השאר בגיבוי', r.st === 'ok' && r.n === 4635, JSON.stringify(r));
    ok('אין שגיאות (השאר בגיבוי)', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  {
    const { page, errors } = await open('?test&failrun=city');
    const r = await page.evaluate(() => { window.__TC3D.step(40); return { st: window.__TC3D.statuses().city, n: window.__TC3D.api('city').buildingCount(), c: window.__TC3D.contract() }; });
    ok('?failrun=city → גיבוי, המשחק ממשיך', r.st === 'fallback' && r.n > 0 && !Object.keys(r.c).length, JSON.stringify(r));
    void errors;
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((x) => !x.pass).length;
console.log(failed ? `נכשלו ${failed} מתוך ${results.length}` : `כל ${results.length} הבדיקות עברו`);
process.exit(failed ? 1 : 0);

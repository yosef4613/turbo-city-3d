#!/usr/bin/env node
// המעבורת לאי (port/ferry.js), בדפדפן אמיתי ובמקשים, כמו שחקן:
//   ברכב — נוסעים מהכביש דרך המזח אל הסיפון, מפליגים, יוצאים מהרכב באמצע הים והולכים על הסיפון, חוזרים, ויורדים בנהיגה אל כביש האי;
//   ברגל — עולים, מדלגים (F), ויורדים במרינה · מכוניות העיר עולות, מפליגות, יורדות וחוזרות להיות תנועה · לילה, m23, רחוק, שמירה.
// צריך dist בנוי (או TC3D_DIST). שימוש: node tests/port/ferry.mjs [--shots <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const ok = (c, msg, info = '') => { console.log((c ? '✓ ' : '✗ ') + msg + (info !== '' ? ' — ' + info : '')); if (!c) fails++; };
const errs = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); else if (m.type() === 'warning' && !/GL Driver|KHR_/.test(m.text())) console.log('אזהרה: ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => errs.push(e.stack || e.message));
await page.goto(`${server.url}?test&seed=${arg('--seed', '3')}&tod=11&rq=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const ev = (f, a) => page.evaluate(f, a);
const shot = async (name) => { if (!SHOTS) return; await ev(() => { window.__TC3D.step(2); }); for (let i = 0; i < 4; i++) { await page.waitForTimeout(250); await ev(() => window.__TC3D.render()); } await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 72 }); };

await ev(() => {
  const T = window.__TC3D, A = (n) => T.api(n), I = T.input, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const H = window.__F = {
    T, A, ax: {}, f: () => A('traffic').port().ferry, s: () => H.f().state(), minGap: 1e9, jump: 0,
    keys(o) { for (const k of ['up', 'down', 'left', 'right', 'boost', 'handbrake']) { const w = !!o[k]; if (w !== !!H.ax[k]) { H.ax[k] = w; if (w) I.hold(k); else I.release(k); } } },
    st(n) { for (; n > 0; n -= 6) { T.engine.loop.step(Math.min(6, n), false); H.fr = (H.fr || 0) + 1; if (H.fr % 3 === 0) H.watch(); if (H.fr % 30 === 0) T.render(); } },
    tap(k) { I.hold(k); H.st(1); I.release(k); H.st(1); },
    until(fn, sec = 60, n = 6) { for (let t = 0; t < sec * 60; t += n) { if (fn()) return true; H.st(n); } return !!fn(); },
    pos: () => A('player').position(),
    // כל 6 צעדים: אין חפיפה בין רכבי המעבורת, ומה שעל הסיפון נשאר עליו
    bad: {}, note(k, v) { (H.bad[k] = H.bad[k] || []).push(v); },
    watch() {
      const s = H.s(), L = s.cars.filter((c) => c.vid);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 30) continue;
        const al = Math.abs(dx * Math.sin(a.h) - dz * Math.cos(a.h)), la = Math.abs(dx * Math.cos(a.h) + dz * Math.sin(a.h));
        if (al < 4.0 && la < 1.6) H.note('חפיפה', [a.st, b.st, +al.toFixed(1), +la.toFixed(1), s.dock, s.phase].join(' '));
      }
      const V = A('vehicles'), W = A('world');
      for (const c of L) { const v = V.get(c.vid); if (v && v.y < 1.2) H.note('שקעה', [c.st, c.side, Math.round(c.x), Math.round(c.z), v.y.toFixed(1)].join(' ')); }
      void W;
    },
    // נהיגה במקשים אל נקודה; vmax במ/ש. stop — לעצור עליה
    drive(pts, vmax = 6, sec = 60) {
      const P = A('player'); let i = 0;
      const done = H.until(() => {
        const p = P.position(); if (P.mode() !== 'drive') return true;
        const [x, z] = pts[i], d = Math.hypot(x - p.x, z - p.z), last = i === pts.length - 1;
        if (d < (last ? 1.6 : 3.2) || (last && d < 8 && (x - p.x) * Math.sin(p.heading) - (z - p.z) * Math.cos(p.heading) < 0)) { if (last) return true; i++; }
        const e = wrap(Math.atan2(x - p.x, -(z - p.z)) - p.heading), want = Math.min(vmax, last ? 1.2 + d * 0.45 : 99, Math.abs(e) > 0.5 ? 3 : 99), v = p.speed || 0;
        H.keys({ up: v < want, down: v > want + 1.2, left: e < -0.05, right: e > 0.05 }); return false;
      }, sec, 2);
      H.keys({ down: 1 }); H.until(() => Math.abs(H.pos().speed || 0) < 0.3, 5, 2); H.keys({ handbrake: 1 }); H.st(10); H.keys({});
      return done && i === pts.length - 1;
    },
    walk(x, z, r = 0.8, sec = 40, sea) { // sea — נקודה מקומית לסיפון
      const P = A('player'); const G = () => { if (!sea) return [x, z]; const s = H.s(), c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + c * x - n * z, s.z + n * x + c * z]; };
      const done = H.until(() => { const p = P.position(), [gx, gz] = G(), d = Math.hypot(gx - p.x, gz - p.z); if (d < r) return true; P.view(Math.atan2(gx - p.x, -(gz - p.z)), -0.2); H.keys({ up: 1, boost: d > 7 }); return false; }, sec, 3);
      H.keys({}); return done;
    },
    local() { const s = H.s(), p = H.pos(), c = Math.cos(s.h), n = Math.sin(s.h), dx = p.x - s.x, dz = p.z - s.z; return { x: +(dx * c + dz * n).toFixed(2), z: +(-dx * n + dz * c).toFixed(2), y: +p.y.toFixed(2) }; },
    prompt: () => { const el = [...document.querySelectorAll('*')].filter((e) => e.children.length < 4 && /מעבורת|יוצאים בעוד|יוצאים מיד|לדלג על ההפלגה/.test(e.textContent || '') && e.offsetParent); return el.length ? el[el.length - 1].parentElement.textContent.trim().replace(/\s+/g, ' ') : ''; },
    money: () => A('economy').money(),
  };
});

// ---------- 1. ברכב: מהכביש אל הסיפון ----------
let r = await ev(() => {
  const H = __F, P = H.A('player');
  P.teleport(957, 1236.2, -1.7); H.st(60);
  H.until(() => { const s = H.s(); return s.dock === 'A' && s.phase === 'load' && s.t < 25 && s.t > 3; }, 400, 30);
  return { s: H.s(), p: H.pos() };
});
ok(r.s.dock === 'A' && r.s.ramp[1] === 1 && r.s.gate.A === 1, 'המעבורת עוגנת במרינה, הרמפה למטה והמחסום פתוח', `t=${r.s.t}`);
await shot('1_road');
r = await ev(() => { const H = __F; const a = H.drive([[937, 1235.4], [926, 1231], [905, 1230.6], [868, 1230.6]], 7); const pr = H.prompt(), p1 = H.pos(); const b = H.drive([[858, 1230.8], [850, 1229.6], [838, 1229.5], [822, 1229.5]], 5, 40); return { a, b, pr, p1, p: H.pos(), L: H.local(), pr2: H.prompt(), s: H.s(), mode: H.A('player').mode() }; });
ok(r.a && r.b && r.mode === 'drive' && Math.abs(r.L.x - 2.5) < 1.6 && Math.abs(r.L.z) < 22 && r.L.y > 1.8 && r.L.y < 3.4, 'נהיגה במקשים דרך המזח והרמפה אל הסיפון', JSON.stringify(r.L));
ok(/מעבורת/.test(r.pr) && /90/.test(r.pr), 'הנחיה ליד המזח', r.pr);
ok(/יוצאים/.test(r.pr2), 'הנחיה על הסיפון', r.pr2);
await shot('2_deck');
r = await ev(() => { const H = __F, m0 = H.money(); const go = H.until(() => H.s().phase === 'sail' && !H.s().dock, 90, 6); const L0 = H.local(); H.st(60 * 12); const L1 = H.local(), s = H.s(); return { go, m: m0 - H.money(), L0, L1, s, pr: H.prompt(), on: H.pos() }; });
ok(r.go && r.s.aboard && r.s.locked.length >= 1, 'יוצאים לדרך עם השחקן', `קשורים ${r.s.locked.length}, על הסיפון ${r.s.cars.filter((c) => c.st === 'deck').length} מכוניות העיר`);
ok(r.m === 90, 'נגבו ‎₪90', String(r.m));
ok(Math.hypot(r.L0.x - r.L1.x, r.L0.z - r.L1.z) < 0.15 && Math.abs(r.L1.y - r.L0.y) < 0.3, 'הרכב נשאר במקומו על הסיפון בהפלגה', JSON.stringify([r.L0, r.L1]));
ok(/לדלג/.test(r.pr), 'הנחיה בהפלגה', r.pr);
await shot('3_sail');
// לוחצים גז באמצע הים: לא מזיז ולא "מחלץ" לכביש
r = await ev(() => { const H = __F; const a = H.local(); H.keys({ up: 1 }); H.st(60 * 9); H.keys({}); const b = H.local(); return { a, b, ab: H.s().aboard }; });
ok(r.ab && Math.hypot(r.a.x - r.b.x, r.a.z - r.b.z) < 0.2, 'גז באמצע ההפלגה — הרכב קשור, בלי חילוץ לכביש', JSON.stringify(r.b));
// יוצאים מהרכב והולכים אל המעקה
r = await ev(() => { const H = __F, P = H.A('player'); H.tap('use'); H.st(150); const m = P.mode(), a = H.local(); const w = H.walk(7.2, 3, 0.7, 14, true); const b = H.local(); H.st(120); const c = H.local(); return { m, a, w, b, c, s: H.s() }; });
ok(r.m === 'foot' && r.w && r.s.aboard && r.c.y > 1.8 && r.c.y < 2.3 && Math.hypot(r.b.x - r.c.x, r.b.z - r.c.z) < 0.4, 'יוצאים מהרכב בלב הים והולכים על הסיפון', JSON.stringify([r.a, r.b, r.c]));
await shot('4_walk');
r = await ev(() => { const H = __F; const p0 = H.local(); H.walk(12, p0.z, 0.5, 4, true); const a = H.local(); return { a }; });
ok(r.a.x < 8.6 && r.a.y > 1.8, 'המעקה עוצר: לא נופלים למים', JSON.stringify(r.a));
r = await ev(() => { const H = __F, P = H.A('player'); const lv = P.lastVehicle(); const s0 = H.s(), q = s0.locked.find((c) => c.id === lv); H.walk(q ? q.lx + 1.9 : 4.6, q ? q.lz : 0, 0.8, 14, true); H.tap('use'); H.st(240); return { m: P.mode(), same: P.vehicle() === lv, L: H.local() }; });
ok(r.m === 'drive' && r.same, 'חוזרים לרכב', JSON.stringify(r));
r = await ev(() => { const H = __F; const t = H.until(() => H.s().dock === 'B' && H.s().phase === 'load', 160, 6); return { t, s: H.s(), L: H.local(), skip: H.s().stats.skipped }; });
ok(r.t && !r.s.locked.length && !r.s.aboard, 'עוגנים באי, הרמפה למטה והרכב משוחרר', `ramp ${r.s.ramp}`);
await shot('5_island');
r = await ev(() => { const H = __F, s = H.s(); const G = (x, z) => { const c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + c * x - n * z, s.z + n * x + c * z]; }; H.until(() => !H.s().cars.some((c) => c.st === 'out' || (c.st === 'deck' && c.s != null && c.lz < 90 && H.s().dock === 'B' && H.s().t < 4)), 60, 6); const a = H.drive([G(2.5, -14), G(1.6, -26), G(1.5, -36), G(1.5, -60), [526, 1820], [517, 1833.5], [508, 1845.5]], 6, 60); return { a, p: H.pos(), road: H.A('world').nearestRoad(H.pos().x, H.pos().z, 30) }; });
ok(r.a && r.p.y > 2 && r.road && r.road.dist < 5, 'יורדים בנהיגה דרך המזח אל כביש האי', JSON.stringify([Math.round(r.p.x), Math.round(r.p.z), r.road && r.road.name]));
r = await ev(() => { const H = __F; H.until(() => !H.s().dock, 120, 30); const s = H.s(); return { s }; });
ok(!r.s.aboard && r.s.stats.landed > 0 && r.s.stats.boarded > 0, 'מכוניות העיר עולות ויורדות', JSON.stringify(r.s.stats));

// ---------- 1ב. יורדים ברגע האחרון: הרמפה כבר עולה, ונוסעים אל היציאה ----------
r = await ev(() => {
  const H = __F, P = H.A('player'); H.until(() => H.s().dock === 'B' && H.s().phase === 'load', 400, 30);
  const s = H.s(), c = Math.cos(s.h), n = Math.sin(s.h), G = (x, z) => [s.x + c * x - n * z, s.z + n * x + c * z];
  P.teleport(...G(2.5, 6), s.h); H.st(30); const on = H.local();
  const cl = H.until(() => H.s().phase === 'close', 120, 2); H.st(30);
  const a = H.drive([G(2.3, -18), G(1.6, -28), G(1.5, -36), G(1.5, -70)], 8, 40), p = H.pos(); return { on, cl, a, p, back: H.s().phase };
});
ok(r.cl && r.a && r.p.y > 1.4, 'נוסעים לרדת כשהרמפה כבר עולה — היא נפתחת שוב, ולא נופלים לים', JSON.stringify([r.on, Math.round(r.p.x), Math.round(r.p.z), +r.p.y.toFixed(1)]));

// ---------- 2. ברגל מהאי לעיר, עם דילוג ----------
r = await ev(() => {
  const H = __F, P = H.A('player'); H.tap('use'); H.st(200);
  P.teleport(529, 1819, 0.785); H.until(() => !H.s().dock, 200, 30); H.st(30);
  const w0 = H.prompt();
  // קצה המזח בלי מעבורת: לא נופלים
  H.walk(575, 1773, 1, 14); const e = H.pos();
  H.until(() => H.s().dock === 'B' && H.s().phase === 'load', 420, 30);
  const s = H.s(), c = Math.cos(s.h), n = Math.sin(s.h), G = (x, z) => [s.x + c * x - n * z, s.z + n * x + c * z];
  H.walk(...G(1.5, -30), 1, 30); H.walk(...G(3.4, -20), 1, 20); H.walk(...G(6.6, 0), 0.8, 20);
  const L = H.local(), m0 = H.money();
  // כרטיס רגלי שנקנה מראש: לא משלמים שוב. הלוח: באי, יוצאת עוד מעט
  const st0 = H.A('traffic').ferry(); let fe = null; const off = H.T.on('ferry:fare', (e) => { fe = { ...e }; });
  H.until(() => !H.s().dock, 120, 6); const pay = m0 - H.money(); if (off) off();
  H.st(300); const a = H.s(), pr = H.prompt(); H.tap('action'); H.st(150); const L2 = H.local(), b = H.s();
  const t = H.until(() => H.s().dock === 'A' && H.s().phase === 'load', 40, 6);
  return { w0, e, L, pay, st0, fe, ab: a.aboard, pr, L2, sk: b.stats.skipped, t, L3: H.local() };
});
ok(/בעוד/.test(r.w0) && /40/.test(r.w0), 'הנחיה ברגל: מתי היא מגיעה', r.w0);
ok(r.e.y > 1.4, 'בקצה המזח בלי מעבורת — נעצרים', JSON.stringify([r.e.x, r.e.y, r.e.z].map((v) => +v.toFixed(1))));
ok(r.L.y > 1.8 && Math.abs(r.L.z) < 27 && r.ab && r.pay === 40, 'עולים ברגל, ‎₪40', JSON.stringify([r.L, r.pay]));
ok(r.st0 && r.st0.docked && r.st0.side === 'isle' && r.st0.arrivesIn.city > 20 && r.fe && r.fe.from === 'isle' && r.fe.car === false, 'הלוח והכרטיס: traffic.ferry() ו-ferry:fare', JSON.stringify([r.st0, r.fe]));
ok(r.sk === 1 && r.t && Math.hypot(r.L.x - r.L3.x, r.L.z - r.L3.z) < 0.6, 'F מדלג על ההפלגה, ויוסף נשאר במקומו', JSON.stringify([r.L2, r.L3]));
await shot('6_marina');
r = await ev(() => { const H = __F, s = H.s(), c = Math.cos(s.h), n = Math.sin(s.h), G = (x, z) => [s.x + c * x - n * z, s.z + n * x + c * z]; H.walk(...G(3.4, 22), 1, 20); H.walk(...G(-1.4, 33), 1, 20); const w = H.walk(912, 1232, 1.5, 40); return { w, p: H.pos() }; });
ok(r.w && r.p.y > 1.4, 'יורדים ברגל אל המרינה', JSON.stringify([Math.round(r.p.x), Math.round(r.p.z)]));

// ---------- 3. עומדים במרינה עשר דקות: תנועה, תורים, בלי תקיעה ----------
r = await ev(() => {
  const H = __F, P = H.A('player'); const lv = P.lastVehicle(); if (lv) H.A('vehicles').despawn(lv); H.T.setTime(10); P.teleport(917, 1237, -1.7); H.bad = {}; const a = H.s().stats, t0 = [];
  let was = H.s().dock, dep = 0, maxDock = 0, still = 0, maxStill = 0;
  for (let i = 0; i < 10 * 60; i++) { H.st(60); const s = H.s(); if (s.dock !== was) { if (!s.dock) { dep++; t0.push(i); } was = s.dock; } if (s.dock) maxDock = Math.max(maxDock, s.t); const st = s.cars.some((c) => ((c.st === 'out' && c.s < H.f().routes()[c.side].sOff) || (c.st === 'in' && c.slot != null)) && c.v < 0.05); still = st ? still + 1 : 0; maxStill = Math.max(maxStill, still); }
  const b = H.s(); return { dep, maxDock, maxStill, bad: H.bad, a, b: b.stats, cars: b.cars.length };
});
ok(r.dep >= 3 && r.maxDock < 110, 'עשר דקות: יוצאת ומגיעה בזמן', `${r.dep} יציאות, העגינה הארוכה ${Math.round(r.maxDock)} שנ'`);
ok(r.b.boarded - r.a.boarded >= 4 && r.b.landed - r.a.landed >= 3, 'מכוניות עולות ויורדות כל הזמן', `עלו ${r.b.boarded - r.a.boarded}, ירדו ${r.b.landed - r.a.landed}, פנו מהכביש ${r.b.diverted}`);
ok(r.maxStill < 30, 'אף מכונית לא נתקעת על הרמפה', r.maxStill + ' שנ\'');
ok(!Object.keys(r.bad).length, 'אין חפיפה ואין מכונית ששקעה', JSON.stringify(Object.fromEntries(Object.entries(r.bad).map(([k, v]) => [k, [v.length, ...v.slice(0, 4)]]))));

// ---------- 3ב. רכב נטוש חוסם את המזח: המעבורת לא נתקעת ----------
r = await ev(() => {
  const H = __F, P = H.A('player'), V = H.A('vehicles'); P.teleport(884, 1239, 0);
  const id = V.spawn('van', { x: 896, z: 1233.4, heading: 1.57 }, { driver: 'none' });
  H.until(() => !H.s().dock, 200, 30); const n0 = H.s().stats.trips; H.bad = {};
  const t = H.until(() => H.s().stats.trips >= n0 + 2, 600, 30); const s = H.s(); V.despawn(id); return { t, bad: H.bad, s: s.stats };
});
ok(r.t && !Object.keys(r.bad).length, 'רכב נטוש על המזח — ממשיכים להפליג', JSON.stringify([r.s, r.bad]).slice(0, 300));

// ---------- 4. לילה, סערת m23, רחוק, שמירה ----------
r = await ev(() => {
  const H = __F, T = H.T, P = H.A('player'); const o = {};
  P.teleport(917, 1237, -1.7); T.setTime(1.5);
  H.until(() => H.s().dock === 'A', 260, 30); T.setTime(1.5); H.until(() => H.s().t > 75, 90, 30); o.night = H.s().dock === 'A' && H.s().phase === 'load'; T.setTime(11); H.until(() => !H.s().dock, 60, 30); o.day = !H.s().dock;
  // רחוק: בלי רכבים, ממשיכה לעבוד
  P.teleport(2200, 2000, 0); H.st(60); const n0 = H.s().stats.trips; H.st(60 * 330); const s = H.s(); o.far = s.stats.trips - n0; o.vids = s.cars.filter((c) => c.vid).length;
  // שמירה באמצע ההפלגה → טעינה על היבשה
  P.teleport(921, 1232, -Math.PI / 2); H.until(() => H.s().dock === 'A' && H.s().phase === 'load' && H.s().t < 20, 400, 30);
  { const s = H.s(); const G = (x, z) => { const c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + c * x - n * z, s.z + n * x + c * z]; }; P.teleport(...G(6.6, 5), 0); H.st(20); o.on = H.local(); const m0 = H.money(), off = H.T.on('ferry:fare', (e) => { e.paid = 40; }); H.until(() => !H.s().dock, 120, 6); o.free = m0 - H.money(); off && off(); H.st(60 * 25); o.sea = H.s().aboard; }
  T.save('ferry'); P.teleport(917, 1237, 0); H.until(() => H.s().dock === 'B', 200, 30); T.load('ferry'); H.st(120); const p = H.pos(); o.load = { x: Math.round(p.x), z: Math.round(p.z), y: +p.y.toFixed(1), water: H.A('world').isWater(p.x, p.z), ab: H.s().aboard };
  return o;
});
ok(r.night && r.day, 'בלילה לנה במרינה, וביום יוצאת', JSON.stringify([r.night, r.day]));
ok(r.far >= 2 && r.vids === 0, 'רחוק מהשחקן: ממשיכה בלוח הזמנים בלי רכבים', `${r.far} הפלגות`);
ok(r.free === 0, 'כרטיס שנקנה מראש — לא משלמים שוב', String(r.free));
ok(r.sea && r.on.y > 1.8 && !r.load.ab && !r.load.water && r.load.y > 1, 'שמירה באמצע הים — אחרי טעינה עומדים על היבשה', JSON.stringify([r.on, r.load]));
ok(!errs.length, 'בלי שגיאות', errs.slice(0, 3).join(' | ').slice(0, 400));
console.log(fails ? `✗ ${fails} כישלונות` : '✓ המעבורת תקינה');
await Promise.race([browser.close(), new Promise((q) => setTimeout(q, 3000))]);
process.exit(fails ? 1 : 0);

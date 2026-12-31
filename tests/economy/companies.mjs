#!/usr/bin/env node
// החברות הגדולות (r5-econ) נראות בעיר עם הסמל של טורבו: אוטובוסים, מוניות, מטוסים והנמל — אחרי קנייה, אחרי שמירה וטעינה, ואחרי מכירה חוזרים.
// בודק בעולם עצמו (רשימת הרכבים, אטלס המטוסים, הסצנה), ושאף תוכנית שיידר לא מתקמפלת בגלל הקנייה.
// שימוש: node tests/economy/companies.mjs [--no-build]   ·  TC3D_DIST — בנייה אחרת · TC3D_QUALITY — low (ברירת מחדל) / high
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (!process.argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const q = process.env.TC3D_QUALITY || 'low';

async function open(extra = '') {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&tod=12&quality=${q}${extra}`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 300000 });
  await page.evaluate(() => {
    const T = window.__TC3D;
    window.K = {
      go(x, z, h = 0) { T.api('player').teleport(x, z, h); T.api('render').setCameraOverride({ x, y: 30, z: z + 40, lx: x, ly: 0, lz: z, fov: 55 }); },
      run(sec) { for (let i = 0; i < sec; i++) T.stepOnly(60); T.step(2); },
      // האוטובוסים — רק של הקווים. מהרציפים של התחנה המרכזית (depots/live.js) יוצאים גם אוטובוסים של חברות אחרות, והם לא של co_bus
      types() { const o = {}, add = (t) => { o[t] = (o[t] || 0) + 1; }; for (const v of T.api('vehicles').list()) if (v.driver === 'ai' && v.type !== 'bus' && v.type !== 'turbo_citybus') add(v.type); for (const b of T.state().traffic.transit.buses) if (b.type) add(b.type); return o; },
      brand() { const F = globalThis.__airportFleet; return F ? F.debug().rows.filter((r) => r.brand).map((r) => r.id) : null; },
      board() { return T.state().traffic.transit.airport.flights.arr.concat(T.state().traffic.transit.airport.flights.dep).filter((f) => f.name === 'טורבו אוויר').length; },
      port() { const m = T.api('render').scene().getObjectByName('economy-port-mark'); return m ? { vis: m.visible, tris: m.geometry.attributes.position.count / 3 } : null; },
      programs: () => T.api('render').renderer().info.programs.filter((p) => !/^sky-/.test(p.name)).length, // בלי ספינת האוויר: היא נטענת ברקע באותו זמן
      circuit() { const g = T.api('render').scene().getObjectByName('transit'); for (const o of g.children) if (o.userData.strobe && o.userData.info && o.userData.info.id === 'AC-TP-01' && o.children[0]) { const c = o.children[0].geometry.attributes.color; let y = 0; for (let i = 0; i < c.count; i++) if (c.getX(i) > 0.8 && c.getY(i) > 0.4 && c.getY(i) < 0.55 && c.getZ(i) < 0.05) y++; return Math.round((100 * y) / c.count); } return null; },
    };
  });
  return { page, errors };
}
const E = (p, fn, a) => p.evaluate(fn, a);

try {
  const { page, errors } = await open();
  // המרכז: שלושת הקווים והמוניות. קודם — כמו תמיד
  await E(page, () => { K.go(1950, 1770); K.run(40); });
  const t0 = await E(page, () => K.types());
  ok('לפני הקנייה: אוטובוסים רגילים, ואין אוטובוס טורבו', !t0.turbo_citybus && t0.bus > 0, JSON.stringify({ bus: t0.bus, taxi: t0.taxi, taximpv: t0.taximpv, turbo_taxi: t0.turbo_taxi }));
  ok('לפני הקנייה: אין מטוס בעטיפה של טורבו ואין סימן בנמל', !(await E(page, () => K.brand().length)) && !(await E(page, () => K.port())));
  await E(page, () => { K.go(1400, 2810); K.run(3); });
  const pr0 = await E(page, () => K.programs());
  const got = await E(page, () => { const T = window.__TC3D, X = T.api('economy'); T.emit('story:chapter', { chapter: 6 }); X.add(200000, 'test'); return ['co_taxi', 'co_bus', 'co_port', 'co_air'].map((i) => X.buyBusiness(i) && X.own(i)); });
  ok('ארבע החברות נקנו', got.every(Boolean), got.join(' '));
  // הנמל
  await E(page, () => K.run(3));
  const linked = await E(page, () => { K.run(1); return K.port(); });
  const pr1 = await E(page, () => K.programs());
  if (linked) {
    ok('בנמל: רשת אחת של מכולות ושלט, עד 300 משולשים', linked.vis && linked.tris <= 300, JSON.stringify(linked));
    ok('הסימן בנמל לא קימפל תוכנית שיידר', pr1 === pr0, `${pr0} → ${pr1}`);
  } else if (fs.readFileSync(path.join(ROOT, 'src/systems/economy/index.js'), 'utf8').includes('createPortMark')) ok('הסימן בנמל נבנה', false);
  else console.log('· דילוג: הסימן בנמל (port_mark.js) עוד לא מחובר ב-economy/index.js');
  // המטוסים (המצלמה בנמל — אף אחד לא רואה)
  const air = await E(page, () => { K.run(6); return { brand: K.brand(), board: K.board(), circuit: K.circuit() }; });
  ok('מטוסי קונפטי בשדה — בעטיפה של טורבו, והשם בלוח הטיסות', air.brand.join() === 'confetti:0' && air.board > 0, JSON.stringify(air));
  ok('המטוס שמעל העיר — צהוב', air.circuit > 20, air.circuit + '% מהקודקודים');
  // האוטובוסים והמוניות: מגיעים למרכז אחרי הקנייה
  await E(page, () => { K.go(1950, 1770); K.run(45); });
  const t1 = await E(page, () => K.types());
  ok('שלושת הקווים נוסעים באוטובוס של טורבו', t1.turbo_citybus > 0 && !t1.bus, JSON.stringify({ bus: t1.bus, turbo_citybus: t1.turbo_citybus }));
  ok('המוניות בתנועה הן מוניות טורבו', t1.turbo_taxi > 0 && !t1.taxi && !t1.taximpv, JSON.stringify({ taxi: t1.taxi, taximpv: t1.taximpv, turbo_taxi: t1.turbo_taxi }));
  // אותן מידות, תחנות ועלייה לאוטובוס
  const same = await E(page, () => { const V = window.__TC3D.api('vehicles'), a = V.spec('bus'), b = V.spec('turbo_citybus'); return ['len', 'w', 'h', 'wb', 'mass', 'vmax', 'seats', 'kind', 'power'].filter((k) => a[k] !== b[k]); });
  ok('אותן מידות ואותה פיזיקה כמו האוטובוס הרגיל', !same.length, same.join());
  const ride = await E(page, () => {
    const T = window.__TC3D, V = T.api('vehicles');
    T.api('player').exit(); T.stepOnly(180); // ברגל
    for (let i = 0; i < 400; i++) {
      T.stepOnly(15);
      const b = V.list().find((v) => v.type === 'turbo_citybus' && v.driver === 'ai');
      if (!b) { K.run(2); continue; }
      const p = T.api('player').position();
      if (Math.hypot(p.x - b.x, p.z - b.z) > 60) T.api('player').teleport(b.x + 5 * Math.cos(b.heading), b.z + 5 * Math.sin(b.heading), b.heading);
      if (Math.abs(b.speed) > 0.6) continue;
      T.api('player').teleport(b.x + 2.4 * Math.cos(b.heading), b.z + 2.4 * Math.sin(b.heading), b.heading);
      T.stepOnly(2);
      if (T.api('traffic').boardBus(b.id)) { T.stepOnly(240); const n = V.get(b.id); return { i, driver: n && n.driver }; }
    }
    return null;
  });
  ok('עולים על אוטובוס טורבו ונוהגים בו (boardBus)', !!ride && ride.driver === 'player', JSON.stringify(ride));
  await E(page, () => { const T = window.__TC3D, V = T.api('vehicles'); for (const v of V.list()) if (v.type === 'turbo_citybus' && v.driver !== 'ai') { T.api('player').exit && T.api('player').exit(); T.stepOnly(60); V.despawn(v.id); } });
  // שמירה, מכירה (הכול חוזר), ואז טעינה — הבעלות חוזרת בלי אירוע קנייה
  await E(page, () => { K.go(1400, 2810); K.run(2); window.__TC3D.save('co'); const X = window.__TC3D.api('economy'); for (const i of ['co_taxi', 'co_bus', 'co_port', 'co_air']) X.sellBusiness(i); K.run(8); });
  const back = await E(page, () => { const r = { brand: K.brand(), port: K.port(), circuit: K.circuit() }; K.go(1950, 1770); K.run(45); return { ...r, t: K.types() }; });
  ok('אחרי מכירה הכול חוזר לקדמותו', !back.brand.length && !back.port && back.circuit < 20 && !back.t.turbo_citybus && back.t.bus > 0 && back.t.taxi + (back.t.taximpv || 0) > 0, JSON.stringify({ brand: back.brand, port: back.port, circuit: back.circuit, bus: back.t.bus, turbo_citybus: back.t.turbo_citybus, taxi: back.t.taxi, taximpv: back.t.taximpv }));
  await E(page, () => { window.__TC3D.load('co'); K.run(4); });
  const st = await E(page, () => { K.run(2); return { own: ['co_taxi', 'co_bus', 'co_port', 'co_air'].map((i) => window.__TC3D.api('economy').own(i)), brand: K.brand(), port: !!K.port() }; });
  ok('אחרי טעינת שמירה: הבעלות, המטוסים והנמל — בלי אירוע קנייה', st.own.every(Boolean) && st.brand.length === 1 && st.port === !!linked, JSON.stringify(st));
  await E(page, () => { K.go(1950, 1770); K.run(45); });
  const t2 = await E(page, () => K.types());
  ok('אחרי טעינת שמירה: אוטובוסים ומוניות של טורבו', t2.turbo_citybus > 0 && !t2.bus && !t2.taxi && !t2.taximpv, JSON.stringify({ bus: t2.bus, turbo_citybus: t2.turbo_citybus, turbo_taxi: t2.turbo_taxi, taxi: t2.taxi }));
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();

  // economy בגיבוי: אין חברות, והתנועה רגילה
  const fb = await open('&fallback=economy');
  await E(fb.page, () => { K.go(1950, 1770); K.run(20); });
  const t3 = await E(fb.page, () => ({ t: K.types(), s: window.__TC3D.statuses().traffic }));
  ok('כש-economy בגיבוי התנועה עובדת כרגיל', t3.s === 'ok' && !t3.t.turbo_citybus && !fb.errors.length, JSON.stringify({ s: t3.s, e: fb.errors.slice(0, 2) }));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await browser.close();
await server.close();
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר');
process.exit(bad ? 1 : 0);

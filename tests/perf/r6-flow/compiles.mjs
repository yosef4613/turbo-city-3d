#!/usr/bin/env node
// כלי (r6-flow): קומפילציות שיידר אחרי הטעינה — לכל תרחיש, אילו תוכניות חדשות נוצרו ומי החומר שגרם להן.
// node tests/perf/r6-flow/compiles.mjs [quality=low] [scenarios=all|start,night,...] [--json out.json] [--keys]
//   ‏TC3D_DIST — בנייה אחרת (מומלץ: בלי כיווץ — vite build --minify false — כדי שיופיעו שמות)
// כל תרחיש בדף חדש (?test&rq=<q>&tod=<tod>): הלוג "קומפילציה מראש" ומספר התוכניות; ברגע ש-window.__TC3D נחשף (אחרי
// prewarm, לפני הפריים הראשון) מותקן "וו" על מערך התוכניות של three (info.programs.push) ועל renderBufferDirect /
// properties.get — כל תוכנית חדשה נרשמת עם החומר (שם/סוג), הרשת שצוירה (שרשרת השמות עד הסצנה), שלב התרחיש
// (frame0 — הפריים הראשון ופריימי הדפדפן לפני התרחיש) ומפתח המטמון המפורק (keyparse). ‏--keys — גם מחסנית הקריאה.
// התרחישים:
//   start   — נסיעה קצרה מנקודת ההתחלה (12:00)
//   night   — 12:00 → T.setTime(17…22) בצעדים, ונסיעה בלילה
//   dawn    — 22:00 → 4…8 בצעדים (הירח → השמש)
//   rain    — render.setWeather('rain',0), נסיעה; ואחר כך storm (ברקים)
//   police  — police.setWanted(3) ונסיעה (ניידות, מסוק, זרקור) — בלילה (21:00)
//   home    — ליד הדלת, כניסה (E), הליכה, יציאה
//   airport — טלפורט ל-airport_terminal, הליכה/נסיעה, מבט סביב
//   npc     — npc.scene לכל הדמויות ליד השחקן + שיחה
//   gate    — מסלול השער (4 תחנות, כמו tests/perf/gate.mjs) ב-12:00 וב-22:00 (שני דפים)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { parseKey } from './keyparse.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith('--')));
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1] === '--json'));
const Q = pos[0] || 'low';
const ALL = ['start', 'night', 'dawn', 'rain', 'police', 'home', 'airport', 'npc', 'gate'];
const want = !pos[1] || pos[1] === 'all' ? ALL : pos[1].split(',');
const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const SHOW_KEYS = flags.has('--keys');

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

// בתוך הדף: הוו על התוכניות החדשות — מותקן ברגע ש-window.__TC3D נחשף (אחרי prewarm, לפני הפריים הראשון)
function installHook(T) {
  const R = T.api('render'), ren = R && R.renderer && R.renderer();
  if (!ren) return;
  const progs = ren.info.programs;
  const H = (window.__cmp = { phase: 'frame0', list: [], lastMat: null, lastObj: null, base: progs.length });
  const chain = (o) => { const n = []; for (let x = o; x && !x.isScene && n.length < 6; x = x.parent) n.push((x.name || x.type) + (x.isInstancedMesh ? '[I]' : x.isSkinnedMesh ? '[S]' : x.isBatchedMesh ? '[B]' : '')); return n.reverse().join('>'); };
  const origGet = ren.properties.get;
  ren.properties.get = function (o) { if (o && o.isMaterial) H.lastMat = o; return origGet.call(this, o); };
  const origRBD = ren.renderBufferDirect;
  ren.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) { H.lastObj = obj; H.lastMat = mat; return origRBD.call(this, cam, sc, geo, mat, obj, grp); };
  const origPush = progs.push;
  progs.push = function (...a) {
    for (const p of a) {
      const st = (new Error().stack || '').split('\n').slice(2).map((s) => s.trim().replace(/^at /, '').replace(/ \(.*\)$/, '')).filter((s) => !/^(Array|new|Object)\b/.test(s));
      const viaCompile = st.some((s) => /\bcompile/.test(s));
      const m = H.lastMat, o = viaCompile ? null : H.lastObj;
      H.list.push({
        phase: H.phase, name: p.name, key: p.cacheKey,
        mat: m ? (m.name || '') + '(' + m.type + ')' : '?',
        obj: o ? chain(o) : viaCompile ? '(compile)' : '?',
        stack: st.slice(0, 7).join(' < '),
      });
    }
    return origPush.apply(this, a);
  };
}

async function openPage(tod, extra = '') {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(300000);
  const logs = [], errors = [];
  page.on('console', (m) => { const t = m.text(); if (/קומפילציה מראש/.test(t)) logs.push(t); if (m.type() === 'error') errors.push(t.slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(`(() => { const install = ${installHook.toString()}; let v;
    Object.defineProperty(window, '__TC3D', { configurable: true, get: () => v, set(x) { v = x; try { install(x); } catch (e) { console.error('hook', e && e.message); } } }); })()`);
  await page.goto(server.url + `?test&nosave&rq=${Q}&tod=${tod}${extra}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const prewarm = await page.evaluate(() => ({ ready: window.__cmp ? window.__cmp.base : -1 }));
  return { page, logs, errors, prewarm };
}

// התרחישים — כל אחד פונקציה שרצה בדף (phase(name) מסמן שלב)
const SCN = {
  start: { tod: 12, run: () => {
    const T = window.__TC3D, ph = (n) => { window.__cmp.phase = n; };
    ph('drive'); T.input.hold('up'); T.step(240); T.input.hold('left'); T.step(30); T.input.clear(); T.step(60);
  } },
  night: { tod: 12, run: () => {
    const T = window.__TC3D, ph = (n) => { window.__cmp.phase = n; };
    T.step(5);
    for (const h of [16, 17, 17.5, 18, 18.5, 19, 19.5, 20, 21, 22]) { ph('tod' + h); T.setTime(h); T.step(30); }
    ph('drive22'); T.input.hold('up'); T.step(240); T.input.clear(); T.step(30);
  } },
  dawn: { tod: 22, run: () => {
    const T = window.__TC3D, ph = (n) => { window.__cmp.phase = n; };
    T.step(5);
    for (const h of [2, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 10]) { ph('tod' + h); T.setTime(h); T.step(30); }
  } },
  rain: { tod: 12, run: () => {
    const T = window.__TC3D, R = T.api('render'), ph = (n) => { window.__cmp.phase = n; };
    T.step(5);
    ph('rain'); R.setWeather('rain', 0); T.input.hold('up'); T.step(240);
    ph('storm'); R.setWeather('storm', 0); T.step(300);
    ph('fog'); R.setWeather('fog', 0); T.step(60);
    ph('clear'); R.setWeather('clear', 0); T.step(60); T.input.clear();
  } },
  police: { tod: 21, run: () => {
    const T = window.__TC3D, P = T.api('police'), ph = (n) => { window.__cmp.phase = n; };
    T.step(10);
    ph('wanted3'); P.setWanted(3, 'test'); T.step(60);
    ph('drive'); T.input.hold('up');
    for (let i = 0; i < 10; i++) { T.step(60); if (i % 3 === 2) { T.input.hold('left'); T.step(20); T.input.release('left'); } }
    T.input.clear();
    ph('stand'); for (let i = 0; i < 10; i++) T.step(60);
    ph('wanted5'); P.setWanted(5, 'test'); for (let i = 0; i < 8; i++) T.step(60);
    ph('clear'); P.clear('test'); T.step(120);
  } },
  home: { tod: 12, run: () => {
    const T = window.__TC3D, H = T.api('home'), ph = (n) => { window.__cmp.phase = n; };
    T.step(5);
    ph('door'); const d = H.info().door; T.api('player').teleport(d.x, d.z + 0.6, d.heading); T.step(30);
    ph('enter'); T.input.hold('up'); for (let i = 0; i < 180 && !H.inside(); i++) T.step(1); T.input.release('up'); T.step(30); // בהליכה דרך הדלת
    ph('walk'); T.input.hold('up'); T.step(90); T.input.release('up');
    ph('basement'); H.walkTo(-7.3, 0.89, -Math.PI / 2, 'basement'); T.step(30);
    ph('night'); T.setTime(22); T.step(30);
    ph('exit'); H.exit(); T.step(60);
  } },
  airport: { tod: 12, run: () => {
    const T = window.__TC3D, W = T.api('world'), C = T.api('city'), R = T.api('render'), ph = (n) => { window.__cmp.phase = n; };
    T.step(5);
    const p = W.poi('airport_terminal');
    ph('teleport'); const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    T.api('player').teleport(n.x, n.z, n.heading || 0); T.step(60);
    ph('look'); for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; R.setCameraOverride({ x: p.x + Math.cos(ang) * 120, y: 40, z: p.z + Math.sin(ang) * 120, lx: p.x, ly: 5, lz: p.z, fov: 60 }); T.step(10); }
    R.setCameraOverride(null);
    ph('drive'); T.input.hold('up'); T.step(240); T.input.clear();
    ph('night'); T.setTime(22); T.step(60);
  } },
  npc: { tod: 12, run: () => {
    const T = window.__TC3D, N = T.api('npc'), ph = (n) => { window.__cmp.phase = n; };
    if (!N) { window.__cmp.phase = 'no-npc'; return; }
    T.step(5);
    const IDS = ['zeev', 'mordechai', 'shuki', 'shmuel', 'shabtai', 'gideon', 'nahum', 'alon', 'mayor', 'yoni'];
    for (const id of IDS) {
      ph('scene:' + id);
      try { N.scene(id); const g = N.get(id); if (g) T.api('player').teleport(g.x + 6, g.z + 6, 0); } catch { /* */ }
      T.step(20);
    }
    ph('converse'); try { N.converse('zeev', [{ id: 'x.1', char: 'zeev', text: 'שלום' }, { id: 'x.2', char: 'yosef', text: 'שלום' }]); } catch { /* */ }
    T.step(200);
    ph('night'); T.setTime(21); T.step(30);
  } },
};
function gateRun() {
  const T = window.__TC3D, W = T.api('world'), C = T.api('city'), ph = (n) => { window.__cmp.phase = n; };
  for (const id of ['city_square', 'old_town_market', 'river_bridge_suspension', 'port_containers']) {
    const p = W.poi(id);
    if (!p) continue;
    ph(id);
    const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
    T.input.clear();
    T.api('player').teleport(n.x, n.z, n.heading || 0);
    T.step(120);
    T.input.hold('up'); T.step(30);
    for (let done = 0; done < 240; done += 30) { T.step(30); if (done % 120 === 90) { T.input.hold('left'); T.step(15); T.input.release('left'); } }
    T.render(); T.render();
  }
  T.input.clear();
}

const out = {};
for (const name of want) {
  const runs = name === 'gate' ? [['gate12', 12, gateRun], ['gate22', 22, gateRun]] : [[name, SCN[name].tod, SCN[name].run]];
  for (const [label, tod, fn] of runs) {
    const t0 = Date.now();
    const { page, logs, errors, prewarm } = await openPage(tod);
    await page.evaluate(`(${fn.toString()})()`);
    const r = await page.evaluate(() => ({ list: window.__cmp.list.map((a) => ({ ...a })), base: window.__cmp.base, total: window.__TC3D.api('render').renderer().info.programs.length }));
    await page.close();
    out[label] = { prewarmLog: logs[0] || null, ready: prewarm.ready, total: r.total, added: r.list, errors };
    console.log(`\n### ${label} (tod ${tod}) — ${logs[0] ? logs[0].replace(/^\[render\]\s*/, '') : 'אין לוג prewarm'} · ב-ready ${prewarm.ready} · בסוף ${r.total} · חדשות ${r.list.length}  (${((Date.now() - t0) / 1000).toFixed(0)} שנ')`);
    for (const a of r.list) {
      const k = parseKey(a.key);
      const fl = k.flags ? k.flags.filter((f) => !/^(reversedDepth|shadowMapEnabled|hasPositionAttribute|vertexNormals|envMap|fog|useFog|opaque)$/.test(f)).join(' ') : '';
      const L = k.numDirLights !== undefined ? ` L${k.numDirLights}/${k.numPointLights}/${k.numSpotLights}/${k.numHemiLights}/sh${k.numDirLightShadows}` : '';
      console.log(`  [${a.phase}] ${a.name || k.shader} · ${a.mat} · ${a.obj} · {${fl}}${L}${k.mapUv && k.mapUv !== 'false' ? ' map' : ''}${k.emissiveMapUv && k.emissiveMapUv !== 'false' ? ' emMap' : ''}${k.custom ? ' obc:' + k.custom.slice(0, 24).replace(/\s+/g, ' ') : ''}`);
      if (SHOW_KEYS) console.log('      ', a.stack.slice(0, 300));
    }
    if (errors.length) console.log('  שגיאות:', errors.slice(0, 5).join(' | '));
  }
}
// סיכום
console.log('\n=== סיכום (' + Q + ') ===');
for (const [k, v] of Object.entries(out)) console.log(`${k.padEnd(9)} ready ${String(v.ready).padStart(3)} · חדשות אחרי הטעינה ${String(v.added.length).padStart(3)} · סה"כ ${v.total}${v.prewarmLog ? ' · ' + v.prewarmLog.replace(/^\[render\]\s*/, '') : ''}`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(out, null, 1));
await browser.close(); await server.close();

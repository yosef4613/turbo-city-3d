#!/usr/bin/env node
// שבע נקודות קבועות, בנייה מול בנייה (r8-fast): זמן צעד, זמן פריים (JS בלבד), קריאות, משולשים, תוכניות, זיכרון וזמן טעינה.
// node tests/perf/spots.mjs run <בנייה> <תווית> <low|high> <קובץ.jsonl> [--draw] [--only square,farm] [--tod 6]   — ריצה אחת (דפדפן אחד), שורה אחת בקובץ
// node tests/perf/spots.mjs cmp <קובץ.jsonl> <תווית לפני> <תווית אחרי>                                   — טבלה: חציון של הריצות, והטווח שלהן
// ‏TC3D_QS='&season=winter&weather=rain' — פרמטרים נוספים לכתובת.
// מודדים לבד במכונה ולסירוגין (לפני, אחרי, אחרי, לפני…). קריאות הציור מבוטלות בזמן המדידה, כך שהמספר הוא החוט הראשי בלבד;
// ‏--draw מוסיף זמן ציור ב-SwiftShader (מעבד, לא כרטיס): מראה כיוון, לא קצב אצל השחקן.
import fs from 'node:fs';
const [mode, ...a] = process.argv.slice(2);
const arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
// [x, z, heading]: ברגל, במקום שרואים ממנו את מה שבודקים. home — הדלת של הבית הנוכחי
// square: מ-3.5 השחקן שם נתקע בתוך מכשול וקופץ בכל צעד (המפה הקטנה מציירת בלי הפסקה) — להשוואה בין גרסאות: squareroad
const SPOTS = { apron: [1850, 3512, 0], square: [1961, 1720.6, 6.224], plaza: [1961, 1736, 6.224], squareroad: [1964, 1764, 6.224], squarewest: [1930, 1700, 6.224], truckdepot: [1044, 2432, 3.14], market: [1335, 1832, 0.151], dealer: [1572.7, 2380.1, 2.686], farm: [1880.2, 93, 3.07], farmyard: [1882.9, 133.5, 3.07], portroad: [1303, 2935, 1.57], portgate: [1406, 2804, 3.3], importlot: [1393, 2866, 2.9], importbuses: [1345, 2822, 3.14], importvans: [1345, 2875, 3.14], importtrucks: [1345, 2946, 3.14], funroad: [905, 1486, -1.57], funpark: [868, 1478, -0.6], palm: null, mall: [2260.1, 1142.8, 3.083], home: null, hills: null,
  village: [1372, -932, 4.1], villagesnow: [1372, -932, 4.1], runway: [2640, 3478, 1.571], overvillage: [1372, -932, 4.1] }; // כפר הנשר (r8-ch8): ביום, בשלג, המסלול של m39, והכפר מהמטוס בשלג
const FARM = { pens: [1908.9, 263.3, 3.07], field: [1835, 207, 1.5], ride: [1835, 207, 1.5], garage: [1413, 2174, 2.9], gbranch: [2680, 1385, -1.957], gyard: [1655, 2974, -2.467] }; // garage/gbranch/gyard: מוסך טורבו, הסניף ליד בית החולים והמתחם הגדול — עם ‎--stage 5 (r8-rooms) // (r8-herd) בין המכלאות, בשדה, ורכיבה על סוס בשדה (בבנייה בלי סוס — אופניים). רק עם ‎--only
const POI = { port: 'port_containers', gate: 'port_gate', bridge: 'river_bridge_suspension', islebridge: 'island_bridge', promenade: 'promenade', marina: 'marina', hospital: 'hospital', airport: 'airport_terminal', sky: 'city_square' }; // על הכביש הקרוב (רק עם ‎--only)
if (mode === 'run') {
  const { chromium } = await import('playwright'); const { serve } = await import('../../tools/serve.mjs');
  const [dist, label, q, out] = a, server = await serve(dist, 0), only = arg('--only', Object.keys(SPOTS).join(',')).split(',');
  const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const page = await br.newPage({ viewport: { width: 640, height: 360 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype; window.__ND = 0; window.__UP = 0;
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; }
    const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) { const f = e[k]; e[k] = function (...x) { if (!window.__ND) return f.apply(this, x); }; } } return e; };
    // גודל המאגרים החיים בכרטיס
    const B = new Map(), cd = P.createBuffer, bb = P.bindBuffer, bd = P.bufferData, db = P.deleteBuffer; const cur = new Map(); window.__B = B;
    P.bindBuffer = function (t, b) { cur.set(t, b); return bb.call(this, t, b); }; P.bufferData = function (t, d, ...r) { const b = cur.get(t); if (b) B.set(b, typeof d === 'number' ? d : d ? d.byteLength : 0); return bd.call(this, t, d, ...r); }; P.deleteBuffer = function (b) { B.delete(b); return db.call(this, b); }; void cd;
  });
  const t0 = Date.now();
  await page.goto(server.url + `?test&realidle&nosave&nomenu&rq=${q}&tod=${arg('--tod', '12')}&seed=7${process.env.TC3D_QS || ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const rec = { label, q, load: (Date.now() - t0) / 1000, spots: {} };
  rec.initMs = await page.evaluate(() => { const l = window.__TC3D.loadTimes(); return l && { ...l.sys }; });
  if (arg('--stage')) await page.evaluate(async (n) => { const T = window.__TC3D; for (let i = 0; i < 40; i++) { T.stepOnly(10); await new Promise((r) => setTimeout(r, 25)); } T.api('growth').setStage(n); T.stepOnly(30); }, +arg('--stage'));
  for (const id of only) rec.spots[id] = await page.evaluate(async ({ id, at, poi, DRAW }) => {
    const T = window.__TC3D, A = (s) => T.api(s), R = A('render'), ren = R.renderer(), gl = ren.getContext(), W = A('world'), P = A('player');
    if (id === 'home') { const d = A('home').info().door; at = [d.x, d.z, d.heading ?? 0]; }
    if (poi) { const p = W.poi(poi), n = A('city').nearestRoad(p.x, p.z, 400) || p; at = [n.x, n.z, n.heading || 0]; }
    if (id === 'palm') { const p = W.poi('palm_hotel') || W.data().poi.find((q) => /palm/.test(q.id)); at = [p.x, p.z, p.heading || 0]; }
    T.input.clear(); window.__ND = 1; P.teleport(at[0], at[1], at[2]);
    if (/village/.test(id)) { for (const f of ['north_road', 'village_lit', 'north_open', 'north_stoves', 'north_bridge', 'north_gifts', 'north_bell']) A('missions').setFlag(f, true); if (id !== 'village') { R.setWeather('snow', 0); if (R.holdSnow) R.holdSnow(1, 0); } }
    if (id === 'overvillage') R.setCameraOverride({ x: at[0] + 190, y: 120, z: at[1] + 110, lx: 1330, ly: 16, lz: -905, fov: 60 });
    if (id === 'sky') R.setCameraOverride({ x: at[0] - 320, y: 210, z: at[1] + 420, lx: at[0], ly: 30, lz: at[1], fov: 60 }); // כמו מהמטוס, מעל המרכז
    if (id === 'ride') { const V = A('vehicles'), v = V.spawn((V.types() || []).includes('horse') ? 'horse' : 'bicycle', { x: at[0], z: at[1], heading: at[2] }, { driver: 'none' }); T.stepOnly(2); P.enter(v, true); T.input.hold('up'); T.input.hold('boost'); }
    const tick = () => new Promise((r) => setTimeout(r, 0));
    for (let i = 0; i < 300; i++) { T.stepOnly(2); if (i % 10 === 0) await tick(); if (i > 150 && !T.loopStats().pending) break; }
    if (window.gc) window.gc();
    T.timing(true); const fr = [], sys = [];
    let acc = 0;
    for (let b = 0; b < 8; b++) { // 8 קבוצות של 30 פריימים ב-45 fps
      T.takeTiming(); const t = performance.now(); for (let i = 0; i < 30; i++) { acc += 4 / 3; const k = Math.floor(acc); acc -= k; T.stepOnly(k); }
      fr.push((performance.now() - t) / 30); sys.push(T.takeTiming());
    }
    let ss = 1e9; for (let b = 0; b < 4; b++) { const t = performance.now(); for (let i = 0; i < 60; i++) T.engine.loop.step(1, false); ss = Math.min(ss, (performance.now() - t) / 60); }
    T.timing(false);
    const o = { at: at.map((v) => +v.toFixed(1)), step: ss, frame: fr.slice().sort((x, y) => x - y)[3], sys: {} };
    for (const k in sys[0]) { const v = sys.map((s) => ((s[k] ? s[k].u + s[k].f : 0) / 30)).sort((x, y) => x - y); o.sys[k] = +v[3].toFixed(3); }
    let c = 0, t = 0; for (let i = 0; i < 4; i++) { T.render(); const s = R.stats(); if (s.calls > c) { c = s.calls; t = s.triangles; } }
    Object.assign(o, { calls: c, tris: t, programs: ren.info.programs.length, geos: ren.info.memory.geometries, tex: ren.info.memory.textures });
    window.__ND = 0;
    if (DRAW) { const px = new Uint8Array(4), sync = () => { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; const d = []; for (let i = 0; i < 4; i++) { T.render(); } sync(); for (let i = 0; i < 6; i++) { const q = performance.now(); T.render(); T.render(); sync(); d.push((performance.now() - q) / 2); } o.draw = d.sort((x, y) => x - y)[2]; }
    if (id === 'sky' || id === 'overvillage') R.setCameraOverride(null);
    if (window.gc) { window.gc(); window.gc(); } o.heap = performance.memory.usedJSHeapSize / 1048576; let b = 0; for (const v of window.__B.values()) b += v; o.buf = b / 1048576;
    return o;
  }, { id, at: SPOTS[id] || FARM[id], poi: { ...POI, hills: 'hills_lookout' }[id], DRAW: a.includes('--draw') });
  rec.errs = errs.slice(0, 3); fs.appendFileSync(out, JSON.stringify(rec) + '\n');
  console.log(label, q, 'load', rec.load.toFixed(1), Object.entries(rec.spots).map(([k, v]) => `${k} ${v.frame.toFixed(2)}/${v.calls}/${Math.round(v.tris / 1000)}k${v.draw ? '/' + v.draw.toFixed(0) : ''}`).join(' · '), errs.length ? errs[0] : '');
  await br.close(); await server.close();
} else {
  const [file, A, B] = a, L = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const med = (v) => v.slice().sort((x, y) => x - y)[Math.floor((v.length - 1) / 2)], p = (x, y) => (x ? ((y / x - 1) * 100).toFixed(0) + '%' : '-');
  for (const q of ['low', 'high']) {
    const a = L.filter((r) => r.label === A && r.q === q), b = L.filter((r) => r.label === B && r.q === q); if (!a.length || !b.length) continue;
    console.log(`\n${q} · ${A} ×${a.length} ← ${B} ×${b.length} · טעינה ${med(a.map((r) => r.load)).toFixed(1)} → ${med(b.map((r) => r.load)).toFixed(1)} שנ' [${a.map((r) => r.load.toFixed(1))}] [${b.map((r) => r.load.toFixed(1))}]`);
    for (const id of Object.keys(b[0].spots)) {
      const g = (R, k) => R.filter((r) => r.spots[id]).map((r) => r.spots[id][k]), row = (k, d) => { const x = g(a, k), y = g(b, k); return x[0] == null ? '' : `${k} ${med(x).toFixed(d)}→${med(y).toFixed(d)} (${p(med(x), med(y))})`; };
      console.log(`${id.padEnd(9)} ` + [row('step', 2), row('frame', 2), row('draw', 0), row('calls', 0), row('tris', 0), row('programs', 0), row('heap', 0), row('buf', 0)].filter(Boolean).join(' · ') + `  [${g(a, 'frame').map((v) => v.toFixed(2))}] [${g(b, 'frame').map((v) => v.toFixed(2))}]`);
      const S = {}; for (const [R, k] of [[a, 0], [b, 1]]) for (const s of new Set(R.flatMap((r) => Object.keys(r.spots[id]?.sys || {})))) (S[s] ||= [0, 0])[k] = med(R.map((r) => r.spots[id].sys[s] || 0));
      const d = Object.entries(S).filter(([, v]) => Math.abs(v[1] - v[0]) > 0.04).sort((x, y) => y[1][1] - y[1][0] - (x[1][1] - x[1][0])); if (d.length) console.log('          ' + d.map(([s, v]) => `${s} ${v[0].toFixed(2)}→${v[1].toFixed(2)}`).join(' · '));
    }
  }
}

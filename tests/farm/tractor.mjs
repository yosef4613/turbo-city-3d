#!/usr/bin/env node
// r5-farm (מכונה 88) — הטרקטור והכלים שמאחוריו:
//   · הכלים (בלי דפדפן): ארבעה סוגים, עד 1,500 משולשים, רוחב 4.4 מ', מתחילים בנקודת החיבור, בלי NaN
//   · בעיר, במקשים אמיתיים: עומדים ליד הטרקטור, E — עולים; W — נוסעים (לא מעל ~32 קמ"ש, גם עם Shift); D — סיבוב חד;
//     A/D במהירות מלאה — לא מתהפך; S — לאחור; E — יורדים. כל גלגל נוגע בקרקע, והקדמי הקטן מסתובב מהר יותר מהאחורי
//   · חצר החווה: עולים, נוסעים בשטח ויורדים; והטרקטור לא מופיע בתנועה, בחניות ובקבוצות הדגמים
// שימוש: node tests/farm/tractor.mjs [--no-build] · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { createImplement, IMPL } from '../../src/systems/farm/implements.js';
import { HITCH } from '../../src/systems/vehicles/mesh_tractor.js';
import { PRIVATE, SERVICE, BIKES, FLEET } from '../../src/systems/vehicles/specs.js';
import { farmW, farmH } from '../../src/shared/farm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
let fail = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- הכלים ----------
for (const kind of ['plow', 'seeder', 'sprayer', 'harvester']) {
  const it = createImplement(kind), gs = [it.body, it.spin].filter(Boolean);
  const tri = gs.reduce((s, g) => s + g.attributes.position.count / 3, 0), nan = gs.some((g) => g.attributes.position.array.some((q) => !Number.isFinite(q)));
  it.body.computeBoundingBox();
  const b = it.body.boundingBox, w = b.max.x - b.min.x;
  ok(`${IMPL[kind].name}: עד 1,500 משולשים, רוחב 4.4, מחובר לטרקטור, אורך עד 2.25`, tri <= 1500 && !nan && Math.abs(w - IMPL[kind].width) < 0.06 && b.min.z > 1.8 && b.min.z < HITCH.z && b.max.z - HITCH.z < 2.25 && b.min.y > -0.03 && it.body.attributes.color,
    `${tri} משולשים, רוחב ${w.toFixed(2)}, z ${b.min.z.toFixed(2)}–${b.max.z.toFixed(2)}`);
}
ok('לא בקבוצות הדגמים (פרטיים, שירות, דו־גלגלי, הצי)', ![PRIVATE, SERVICE, BIKES, FLEET].some((l) => l.includes('tractor')));
const mix = fs.readFileSync(path.join(ROOT, 'data/traffic/config.json'), 'utf8') + fs.readFileSync(path.join(ROOT, 'src/systems/city/street/parked_kinds.js'), 'utf8');
ok('לא בתמהיל התנועה ולא בחניות', !/tractor/.test(mix));

// ---------- הדפדפן ----------
const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 128, height: 80 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player');
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
    window.H = {
      T, V, P, raf,
      // טרקטור במקום נתון, ויוסף ברגל לידו (מצד שמאל, 2.6 מ' מהמרכז)
      async setup(x, z, h) {
        if (P.mode() === 'drive') P.exit(true);
        T.step(4);
        P.teleport(x - Math.cos(h) * 2.6, z - Math.sin(h) * 2.6, h + Math.PI / 2);
        for (const v of V.list()) if (v.type === 'tractor') V.despawn(v.id);
        const id = V.spawn('tractor', { x, z, heading: h }, { driver: 'none', color: '#1c5a2b' });
        H.id = id;
        T.step(20); await raf();
        return { id, mode: P.mode(), d: Math.hypot(P.position().x - x, P.position().z - z) };
      },
      // k צעדים, ומה שקרה בהם
      async run(k) {
        const o = { kmh: 0, minUp: 1, rMin: 1e9, path: 0, back: 0 };
        let a = V.get(H.id);
        for (let i = 0; i < k; i++) {
          T.step(1); if (i % 6 === 0) await raf();
          const g = V.get(H.id), dh = Math.atan2(Math.sin(g.heading - a.heading), Math.cos(g.heading - a.heading)), ds = Math.hypot(g.x - a.x, g.z - a.z);
          o.kmh = Math.max(o.kmh, Math.abs(g.kmh)); o.path += ds; o.back = Math.min(o.back, g.speed);
          if (ds > 0.01 && Math.abs(dh) > 1e-3) o.rMin = Math.min(o.rMin, ds / Math.abs(dh));
          const O = V.object3d(H.id); O.updateMatrixWorld(); o.minUp = Math.min(o.minUp, O.matrixWorld.elements[5]);
          a = g;
        }
        o.now = V.get(H.id).kmh; o.mode = P.mode(); o.vid = P.vehicle();
        return o;
      },
      wheels() { let w = null; V.object3d(H.id).traverse((x) => { if (x.isInstancedMesh) w = x; }); const e = w.instanceMatrix.array; return [0, 1, 2, 3].map((i) => { const m = e.subarray(i * 16, i * 16 + 16), k = Math.hypot(m[4], m[5], m[6]); return { k, x: m[12], y: m[13], z: m[14], a: Math.atan2(m[9] / k, m[5] / k) }; }); },
    };
  });
  return page;
}
// לחיצה אמיתית: למטה, כמה צעדים, למעלה
const press = async (page, key) => { await page.keyboard.down(key); await run(page, 4); await page.keyboard.up(key); };
const run = (page, k) => page.evaluate((q) => window.H.run(q), k);
try {
  const page = await open('?test&keys&nosave&nomenu&seed=5&tod=12');
  // כביש ישר, שטוח וריק (בלי תנועה): הטרקטור בנתיב, ויוסף ברגל לידו
  const s0 = await page.evaluate(async () => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world'); T.api('traffic').setDensity(0);
    let best = null, bl = 0;
    for (const e of C.roadGraph().edges) {
      if (e.bridge) continue;
      const p = e.pts, a = p[0], b = p[p.length - 1], D = Math.hypot(b[0] - a[0], b[1] - a[1]); let L = 0;
      for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (L > 300 && D / L > 0.995 && Math.abs(W.heightAt(b[0], b[1]) - W.heightAt(a[0], a[1])) / L < 0.01 && L > bl) { bl = L; best = [a, b, D]; }
    }
    const [a, b, D] = best, ux = (b[0] - a[0]) / D, uz = (b[1] - a[1]) / D, s = D * 0.3, V = window.H.V;
    const r = await window.H.setup(a[0] + ux * s, a[1] + uz * s, Math.atan2(ux, -uz));
    return { ...r, sp: V.spec('tractor'), types: V.types().includes('tractor') };
  });
  ok('הדגם קיים ונוצר', s0.types && !!s0.id && s0.sp.form === 'tractor' && s0.sp.seats === 1, `${s0.sp.name}, ${s0.sp.len}×${s0.sp.w}×${s0.sp.h}`);
  ok('עומדים לידו ברגל', s0.mode === 'foot' && s0.d < 4, s0.d.toFixed(1) + ' מ׳');
  await press(page, 'e');
  let r = await run(page, 260);
  ok('E — עולים על הטרקטור', r.mode === 'drive' && r.vid === s0.id, r.mode);
  const w0 = await page.evaluate(async () => { const H = window.H; await H.raf(); return { w: H.wheels() }; });
  ok('ארבעה גלגלים: אחורי ×1, קדמי ×0.633, כולם על הקרקע', w0.w.every((q) => Math.abs(q.y - 0.75 * q.k) < 0.05) && Math.abs(w0.w[0].k - 0.633) < 0.01 && Math.abs(w0.w[2].k - 1) < 0.01, w0.w.map((q) => (q.y - 0.75 * q.k).toFixed(3)).join(' / '));
  // סיבוב איטי
  await page.keyboard.down('w'); await page.keyboard.down('d');
  r = await run(page, 50); await page.keyboard.up('w'); const r2 = await run(page, 60); await page.keyboard.up('d');
  const R = Math.min(r.rMin, r2.rMin);
  ok('רדיוס סיבוב קטן (עד 5 מ׳)', R > 2 && R < 5, R.toFixed(2) + ' מ׳');
  await page.keyboard.down('w');
  r = await run(page, 300);
  const why = r.kmh > 27 ? '' : ' · ' + JSON.stringify(await page.evaluate(() => { const T = window.__TC3D, g = T.api('vehicles').get(window.H.id), P = T.api('player'); return { hits: T.events(200).filter((e) => /collision|prop/.test(e.type)).slice(-3).map((e) => e.payload || e), up: T.input ? P.controlEnabled() : null, x: g.x, z: g.z, h: g.heading, mode: P.mode(), near: T.api('vehicles').list().filter((v) => v.id !== window.H.id && Math.hypot(v.x - g.x, v.z - g.z) < 9).map((v) => [v.type, v.driver]), menu: T.api('ui').isOpen(), core: T.api('core').mode() }; }));
  ok('W — נוסע, עד כ-32 קמ"ש', r.kmh > 27 && r.kmh < 34, `${r.kmh.toFixed(0)} קמ"ש, ${r.path.toFixed(0)} מ׳${why}`);
  const spin = await page.evaluate(async () => { const H = window.H; await H.raf(); H.T.step(1); const a = H.wheels(); H.T.step(1); const b = H.wheels(), d = (i) => { const q = b[i].a - a[i].a; return Math.atan2(Math.sin(q), Math.cos(q)); }; return { f: [d(0), d(1)], r: [d(2), d(3)], v: H.V.get(H.id).speed }; });
  ok('הגלגל הקדמי מסתובב מהר יותר, ושני הצדדים לאותו כיוון', Math.abs(spin.f[0] / spin.r[0] - 1.58) < 0.12 && Math.sign(spin.f[0]) === Math.sign(spin.r[1]) && Math.sign(spin.f[0]) === Math.sign(spin.f[1]), JSON.stringify(spin.f.concat(spin.r).map((q) => +q.toFixed(3))) + ` ${spin.v.toFixed(1)} מ/ש`);
  await page.keyboard.down('Shift'); r = await run(page, 90); await page.keyboard.up('Shift');
  ok('Shift לא הופך אותו למכונית מרוץ', r.kmh < 34, r.kmh.toFixed(0) + ' קמ"ש');
  let up = 1;
  for (const k of ['a', 'd', 'a', 'd']) { await page.keyboard.down(k); r = await run(page, 55); up = Math.min(up, r.minUp); await page.keyboard.up(k); }
  ok('סלאלום במהירות מלאה — לא מתהפך', up > 0.95, 'up ' + up.toFixed(3));
  await page.keyboard.up('w'); await page.keyboard.down('s'); r = await run(page, 260); await page.keyboard.up('s');
  ok('S — בולם ונוסע לאחור', r.back < -1.5, r.back.toFixed(1) + ' מ/ש');

  // ---------- חצר החווה, ואחר כך התנועה ----------
  const city = page;
  const [x, z] = farmW(0, 190), hF = farmH(0); // בדרך העפר הראשית, צפונה (רחוק מהטרקטור שחונה בחצר)
  const c0 = await city.evaluate(async ([x, z, h]) => { window.H.P.teleport(x, z, h); window.H.T.step(30); return window.H.setup(x, z, h); }, [x, z, hF]);
  ok('בדרך של החווה: הטרקטור נוצר, עומדים לידו ברגל', !!c0.id && c0.mode === 'foot' && c0.d < 4, c0.d.toFixed(1) + ' מ׳');
  await press(city, 'e'); const cE = await run(city, 260);
  ok('גם שם E — עולים', cE.mode === 'drive' && cE.vid === c0.id, cE.mode);
  // mode() הוא drive כבר מתחילת העלייה — ממתינים עד שיושבים וזזים
  await city.keyboard.down('w'); let wait = 0; do { r = await run(city, 40); wait += 40; } while (r.kmh < 3 && wait < 900);
  r = await run(city, 240); await city.keyboard.down('d'); const c2 = await run(city, 90); await city.keyboard.up('d'); const c3 = await run(city, 150); await city.keyboard.up('w');
  ok('נוסע בשטח של החווה, יציב', r.mode === 'drive' && r.path + c2.path + c3.path > 45 && Math.min(r.minUp, c2.minUp, c3.minUp) > 0.9, `${(r.path + c2.path + c3.path).toFixed(0)} מ׳, ${r.kmh.toFixed(0)} קמ"ש, up ${Math.min(r.minUp, c2.minUp, c3.minUp).toFixed(3)}, המתנה ${wait} צעדים`);
  await city.keyboard.down(' '); await run(city, 80); await city.keyboard.up(' ');
  await press(city, 'e'); await run(city, 160);
  const ex = await city.evaluate(() => { const H = window.H, p = H.P.position(), g = H.V.get(H.id); return { mode: H.P.mode(), d: Math.hypot(p.x - g.x, p.z - g.z), dy: p.y - g.y }; });
  ok('E — יורדים, ליד הטרקטור ועל הקרקע', ex.mode === 'foot' && ex.d < 3 && Math.abs(ex.dy) < 0.4, `${ex.d.toFixed(1)} מ׳`);
  const seen = await city.evaluate(async ([own, fx, fz]) => { // חוץ מהטרקטור של החווה עצמה, שחונה בחצר
    const H = window.H, set = new Map(); H.T.api('traffic').setDensity(1);
    for (const [px, pz] of [[2110, 1800], [1500, 1500], [2500, 1200], [1880, 60]]) { H.P.exit(true); H.P.teleport(px, pz, 0); for (let k = 0; k < 40; k++) { H.T.step(6); if (k % 8 === 0) await H.raf(); for (const v of H.V.list()) if (v.id !== own && !(v.type === 'tractor' && v.driver !== 'ai' && Math.hypot(v.x - fx, v.z - fz) < 260)) set.set(v.id, v.type); } }
    return [...set.values()];
  }, [c0.id, x, z]);
  ok('לא מופיע בתנועה', seen.length > 20 && !seen.includes('tractor'), `${seen.length} רכבים, ${new Set(seen).size} דגמים`);
  await city.close();
  ok('אין שגיאות בקונסול', !errors.length, errors.slice(0, 3).join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(fail ? `נכשלו ${fail} מתוך ${n}` : `הכול עבר (${n} בדיקות)`);
process.exit(fail ? 1 : 0);

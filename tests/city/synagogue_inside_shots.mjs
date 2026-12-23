#!/usr/bin/env node
// צילומי בית הכנסת מבפנים. node tests/city/synagogue_inside_shots.mjs --out <dir> [--only a,b] [--q low,high] [--tod 12,18.67,21.5] [--day 1]
// --check — בדיקת תפקוד במקום צילומים. TC3D_DIST — תיקיית הבנייה. לכל צילום: קריאות ציור ומשולשים; שגיאות קונסול מודפסות.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', path.join(ROOT, 'docs', 'v2', 'r4-synagogue')), only = arg('--only', '').split(',').filter(Boolean);
const [VW, VH] = arg('--size', '1280x720').split('x').map(Number);
fs.mkdirSync(OUT, { recursive: true });
// cam: מצלמה חופשית [x, y, z, lx, ly, lz, fov]; walk: [x, z, yaw, pitch] — מאחורי השחקן
const VIEWS = {
  door: { start: 1 }, edge: { walk: [1.4, 13.6, Math.PI + 0.16, 0.34] }, narthex: { walk: [0, 9.2, Math.PI, 0.34] }, hero: { cam: [1.2, 6.6, 13.2, 0, 9.2, 46, 64] }, bima: { walk: [2.4, 24, Math.PI, 0.3] }, ark: { cam: [0.6, 2.4, 50.5, 0, 7.2, 64, 62] }, arkclose: { cam: [2.6, 3.0, 58.4, -0.3, 5.0, 64, 66] },
  up: { cam: [6.6, 1.8, 27, 0, 16, 39, 72] }, chand: { cam: [-4, 9, 30, 0, 13, 38.7, 50] }, side: { cam: [11.1, 1.9, 16, 14, 3.2, 50, 62] }, gallery: { cam: [-6, 2.2, 48, 22, 10.5, 30, 66] }, back: { cam: [0, 2.6, 50, 0, 8.5, 12, 66] },
  books: { cam: [20.4, 1.7, 26, 23.9, 1.9, 31.5, 62] }, vest: { cam: [2.8, 1.7, 5.4, -4, 1.6, 1.2, 70] }, people: { cam: [2.2, 1.65, 44.6, 6.4, 1.2, 50.5, 55] }, study: { cam: [11.3, 1.75, 33.6, 15.4, 0.95, 31.2, 58] }, amud: { cam: [-2.2, 1.7, 50.4, -4.5, 1.2, 53, 50] }, top: { cam: [9, 7.5, 24, 0, 1, 33, 60] },
};
const names = only.length ? only : Object.keys(VIEWS);
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
// --check: כניסה ויציאה פעמיים (בלי דליפה), הליכה אמיתית במקשים מהדלת עד הארון, המצלמה לא בתוך קיר, פעולות, שבת, השחקן חוזר לדלת
async function check() {
  let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + i : ''}`); };
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 }), errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /בית הכנסת/.test(m.text()))) errs.push(m.text()); }); page.on('pageerror', (e) => { errs.push(e.message); console.log('pageerror:', e.message); });
  await page.goto(`${server.url}?test&nosave&nomenu&rq=low&quality=low&tod=10`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const T = window.__TC3D, S = T.api('city').synagogue(), P = T.api('player'), R = T.api('render'), out = { ev: [], calls: [], tris: [] }, nap = (t) => new Promise((q) => setTimeout(q, t));
    const mem = () => ({ g: R.renderer().info.memory.geometries, t: R.renderer().info.memory.textures, p: R.renderer().info.programs.length, k: R.scene().children.length });
    // הולכים אל הדלת מבחוץ (במקשים) עד שבפנים; ומבפנים — אל הדלת עד שבחוץ. מחזירים את הזמן מהחצייה
    const hold = async (cond, max = 500) => { T.input.hold('up'); let n = 0; for (; n < max && !cond(); n++) { T.step(4); await nap(4); } T.input.release('up'); return n < max; };
    const walkIn = async (far) => { const p = P.position(), d = S.door(), dx = -Math.sin(d.heading), dz = Math.cos(d.heading); if (far) P.teleport(d.x + dx * far, d.z + dz * far, d.heading); else P.teleport(p.x, p.z, d.heading); T.step(2); let t = 0; const g = await hold(() => { if (!t && S.state() !== 'out') t = performance.now(); return S.state() === 'in'; }); return { g, ms: Math.round(performance.now() - t), far }; };
    const walkOut = async () => { const I = S.interior(); const g = await hold(() => { const p = I.pos(); if (p) I.face(Math.atan2(0 - p.x, p.z - 0)); return S.state() === 'out'; }); await nap(300); T.step(10); return g && S.state() === 'out'; };
    T.api('core').setTime(10, 2); T.step(5); out.m0 = mem();
    // preload מבעוד מועד: עוצרים 20 מ' מהדלת ומחכים שהכול מוכן
    { const d = S.door(); P.teleport(d.x - Math.sin(d.heading) * 10, d.z + Math.cos(d.heading) * 10, d.heading); const t0 = performance.now(); while (!(S.interior() && S.interior().ready()) && performance.now() - t0 < 60000) { T.step(1); await nap(8); } out.preMs = Math.round(performance.now() - t0); out.stats0 = S.interior() && S.interior().stats(); out.preState = S.state(); }
    const go = async () => { const o = await S.enter(); while (S.state() === 'entering') await nap(30); return o; }, bye = async () => { S.exit(); await nap(400); T.step(10); };
    out.w1 = await walkIn(3); out.in1 = S.state() === 'in'; const I = S.interior(); out.s1 = I.stats(); out.at = I.pos(); T.step(2);
    I.walkTo(0, 9.2, Math.PI, 0.3); out.acts = I.actions(); out.noRun = null; out.path = []; out.camBad = 0; out.camTop = 0;
    // הליכה במקשים: ישר, עוקפים את הבימה, עד המדרגות והבמה שלפני הארון
    const pts = [[0, 26], [6.3, 29.5], [6.3, 37.5], [0, 41], [0, 54], [0, 61.2]];
    const key = (c, d) => (d ? T.input.hold(c) : T.input.release(c));
    key('up', 1); key('boost', 1); let stuck = 0;
    for (const [x, z] of pts) { let n = 0; for (; n < 260; n++) { const p = I.pos(); const d = Math.hypot(x - p.x, z - p.z); if (d < 0.5) break; const yaw = Math.atan2(x - p.x, -(z - p.z)); I.face(yaw); T.step(6); const q = I.pos(), v = Math.hypot(q.x - p.x, q.z - p.z) / 0.1; out.vmax = Math.max(out.vmax || 0, v); if (n % 4 === 0) { const c = I.view(); if (c && c.blocked) out.camBad++; if (n % 16 === 0) { out.calls.push(R.stats().calls); out.tris.push(R.stats().triangles); } } } if (n >= 260) stuck++; out.path.push([+I.pos().x.toFixed(1), +I.pos().z.toFixed(1), +I.pos().y.toFixed(2)]); }
    key('up', 0); key('boost', 0); out.stuck = stuck; T.step(2);
    // מצלמה בנקודות צפופות: גב לקיר, מתחת ליציעה, ליד ארון ספרים, בגומחת הדלת
    for (const [x, z, y] of [[22.9, 30, -Math.PI / 2], [-22.9, 50, Math.PI / 2], [0, 1, Math.PI], [7, 3, -Math.PI / 2], [0, 61, 0], [21, 63.5, 0], [-15, 9, Math.PI]]) { I.walkTo(x, z, y, 0.2); for (let i = 0; i < 6; i++) { T.step(1); await nap(30); } const c = I.view(); if (c.blocked) { out.camBad++; (out.bad = out.bad || []).push([x, z, c]); } }
    I.walkTo(2.4, 20, Math.PI); T.step(2); out.near1 = I.near(); I.act(); T.step(5); out.seated = I.pos().seated; key('up', 1); T.step(40); key('up', 0); out.up = !I.pos().seated && !I.blocked(I.pos().x, I.pos().z); out.upMove = I.pos().z;
    I.walkTo(22.6, 24, Math.PI / 2); T.step(2); out.near2 = I.near(); const t0 = T.api('core').time().tod; I.act(); T.step(2); out.dt = T.api('core').time().tod - t0;
    I.walkTo(0, 6, 0); T.step(90); out.near3 = I.near(); await walkOut(); out.st = S.state(); const p = P.position(), d = S.door(); out.back = Math.hypot(p.x - d.x, p.z - d.z); out.head = Math.abs(Math.cos((p.heading ?? 0) - d.heading) + 1); out.m1 = mem();
    out.loop = []; for (let i = 0; i < 10; i++) { const w = await walkIn(0); T.step(30); const stay = S.state() === 'in'; const q = await walkOut(); T.step(30); out.loop.push([w.g && stay ? 1 : 0, w.ms, q && S.state() === 'out' ? 1 : 0]); if (i === 1) out.m2 = mem(); } out.m3 = mem();
    // התרחקות: משתחרר
    { const d = S.door(); I.dispose(); out.m4 = mem(); void d; }
    T.api('core').setTime(10, 7); T.step(2); out.shabbat = S.isShabbat(); await go(); out.actsS = S.interior().actions(); out.sS = S.interior().stats().people; { const q = S.interior(), p = q.start(); for (const w of [[p.x, p.z, p.yaw], [2.4, 24, Math.PI], [0, 14, Math.PI], [0, 62, 0]]) { q.walkTo(...w, 0.3); for (let i = 0; i < 5; i++) T.step(1); out.calls.push(R.stats().calls); out.tris.push(R.stats().triangles); } } S.interior().walkTo(22.6, 24, Math.PI / 2); T.step(2); out.nearS = S.interior().near(); await bye(); return out;
  });
  ok('preload: מוכן ומוסתר לפני הכניסה', r.stats0 && r.stats0.people && r.preState === 'out', r.preMs + ' מ"ש ' + JSON.stringify([r.stats0.ms, r.stats0.prof])); ok('כניסה בהליכה', r.in1 && r.w1.g && r.w1.ms < 700, JSON.stringify([r.w1, r.at, r.s1.enterMs])); ok('הליכה מהדלת עד הארון בלי להיתקע', r.stuck === 0, JSON.stringify(r.path)); ok('הליכה בלבד (Shift לא מריץ)', r.vmax < 2.6, r.vmax.toFixed(2) + " מ'/ש'");
  ok('המצלמה לא בתוך קיר', r.camBad === 0, r.camBad + ' ' + JSON.stringify(r.bad || '')); ok('≤ 25 קריאות, ≤ 220k משולשים (low)', Math.max(...r.calls) <= 25 && Math.max(...r.tris) <= 220000, Math.max(...r.calls) + ' / ' + Math.max(...r.tris));
  ok('לשבת ולקום', r.near1 === 'sit' && r.seated && r.up, JSON.stringify([r.near1, r.seated, r.up, r.upMove])); ok('ללמוד — 15 דקות', r.near2 === 'learn' && Math.abs(r.dt - 0.25) < 0.02, r.near2 + ' ' + r.dt.toFixed(3));
  ok('יציאה: חזרה לדלת, הפנים החוצה', r.near3 === null && r.st === 'out' && r.back < 1.5 && r.head < 0.05, JSON.stringify([r.near3, r.st, r.back, r.head])); ok('10 פעמים פנימה והחוצה בהליכה', r.loop.every((q) => q[0] && q[2]), JSON.stringify(r.loop)); ok('בלי דליפה, והשחרור מחזיר את הזיכרון', r.m3.g <= r.m2.g && r.m3.t <= r.m2.t && r.m3.p <= r.m2.p && r.m4.g < r.m3.g - 8 && r.m4.t < r.m3.t, JSON.stringify([r.m0, r.m1, r.m2, r.m3, r.m4]));
  ok('שבת: בלי פעולות חול, קהל גדול', r.shabbat && !r.actsS.includes('learn') && r.nearS !== 'learn' && r.sS.total > 90, JSON.stringify([r.actsS, r.nearS, r.sS])); ok('בלי שגיאות', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 600));
  await page.close(); process.exitCode = bad ? 1 : 0;
}
try {
  if (process.argv.includes('--check')) await check();
  else for (const q of arg('--q', 'low').split(',')) for (const tod of arg('--tod', '12').split(',')) {
    const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 }), errs = [];
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /בית הכנסת|THREE/.test(m.text()))) errs.push(m.text()); }); page.on('pageerror', (e) => { errs.push(e.message); console.log('pageerror:', e.message); });
    await page.goto(`${server.url}?test&nosave&nomenu&rq=${q}&quality=${q}&tod=${tod}`);
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 60000 }).catch(() => console.log('לא עלה תוך 60 שנ׳', errs.slice(0, 3)));
    const st = await page.evaluate(async (day) => {
      const T = window.__TC3D; if (day) T.api('core').setTime(T.state().tod ?? T.api('core').time().tod, day);
      const S = T.api('city').synagogue(), ok = await S.enter();
      return { ok, state: S.state(), q: T.api('render').quality(), ...S.interior().stats() };
    }, Number(arg('--day', '0')));
    console.log(q, tod, JSON.stringify(st));
    for (const n of names) {
      const v = VIEWS[n]; const r = await page.evaluate(async ([v]) => {
        const T = window.__TC3D, R = T.api('render'), I = T.api('city').synagogue().interior();
        if (v.start) { const p = I.start(); v.walk = [p.x, p.z, p.yaw, p.pitch]; } const w = v.walk || [v.cam[0], Math.max(2, v.cam[2] - 1), Math.PI, 0];
        I.walkTo(...w); I.hideBody(!v.walk); for (let i = 0; i < (v.walk ? 14 : 3); i++) { T.step(1); if (v.walk) await new Promise((q) => setTimeout(q, 70)); }
        if (v.cam) { const c = v.cam, a = I.toWorld(c[0], c[2]), b = I.toWorld(c[3], c[5]), set = R.setCameraOverride; const p = { x: a[0], y: I.floor + c[1], z: a[1], lx: b[0], ly: I.floor + c[4], lz: b[1], fov: c[6] }; R.setCameraOverride = () => set(p); set(p); for (let i = 0; i < 3; i++) T.step(1); T.render(); const u = R.canvas().toDataURL('image/jpeg', 0.8); const s = R.stats(); R.setCameraOverride = set; return { u, s }; }
        T.render(); return { u: R.canvas().toDataURL('image/jpeg', 0.8), s: R.stats(), cam: I.view() };
      }, [v]);
      const f = `${n}_${String(tod).replace('.', '')}_${q}.jpg`; fs.writeFileSync(path.join(OUT, f), Buffer.from(r.u.split(',')[1], 'base64')); console.log(' ', f, r.s.calls, 'קריאות', r.s.triangles, 'משולשים');
    }
    if (errs.length) console.log('שגיאות:', errs.slice(0, 6).map((e) => e.slice(0, 700)).join('\n'));
    await page.close();
  }
} finally { await browser.close(); server.close(); }

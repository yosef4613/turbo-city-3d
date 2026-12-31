#!/usr/bin/env node
// פנים לכל נכס שאפשר לקנות (r5-biz-inside). שימוש: TC3D_DIST=<בנייה> node tests/inside/biz.mjs --part list|deal|levels [--only regex]
//   list   — לכל נכס ב-economy יש פנים ודלת: חנות (city/inside), מבנה (city/rooms), הקניון, או הטרמינל; ולכל דירה ומשרד נוף מהחלון.
//   deal   — קונים דירה, משדרגים ומוכרים מתוך הבית: המבנה נבנה מחדש, והרמה והבעלות נשמרות; גם חנות, תחנת הדלק והקניון.
//   levels — כל סוגי החנויות ברמות 0–2: החדר גדל, ומהדלת מגיעים ברגל אל כל נקודת F (הרהיטים שנוספו לא חוסמים).
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), PART = opt('--part', 'list'), ONLY = opt('--only') ? new RegExp(opt('--only')) : null;
let pass = 0, fail = 0; const ok = (n, c, i = '') => { c ? pass++ : fail++; if (!c || !av.includes('--quiet')) console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(240000); const errs = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || (m.type() === 'warning' && /חדרים|\[rooms\]|\[inside\]|העסק|הקניון/.test(t))) errs.push(t.slice(0, 300)); }); page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  await page.evaluate(() => {
    const T = window.__TC3D, A = (i) => T.api(i), H = (window.__H = {}); H.nap = (ms) => new Promise((r) => setTimeout(r, ms));
    try { A('police').setEnabled(false); A('traffic').setDensity(0); } catch { /* */ } if (A('player').mode() === 'drive') { A('player').exit(); T.stepOnly(40); }
    H.till = async (f, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { T.stepOnly(4); if (f()) return true; await H.nap(15); } return false; };
    H.R = () => A('city').rooms(); H.I = () => A('city').inside(); H.E = () => A('economy');
  });
  if (PART === 'list') {
    const r = await page.evaluate(() => {
      const { R, I, E } = window.__H, T = window.__TC3D, doors = I().doors(), places = R().places(), props = R().bizProps(), out = [];
      for (const b of E().businesses()) {
        const d = doors.find((q) => q.biz === b.id), p = props.find((q) => q.econ === b.id), pl = p && places.find((q) => q.id === p.place);
        let how = d ? 'חנות ' + d.brand : pl ? 'מבנה ' + pl.id : b.id === 'fuel' && R().has('fuel_1') ? 'מבנה fuel_1' : b.id === 'mall' && T.api('city').mall ? 'הקניון' : b.id === 'co_port' && R().has('port') ? 'מבנה port' : b.id === 'co_bus' && R().has('busco') ? 'מבנה busco' : b.id === 'co_air' ? 'הטרמינל' : b.id === 'farmshop' && T.api('farm').info && T.api('farm').info() ? 'דוכן בחצר החווה' : null; // החנות של החווה: דוכן פתוח, קונים בו ב-F (farm/shop.js)
        const q = d || (pl && pl.doors[0]); out.push({ id: b.id, group: b.group, name: b.name, how, off: q && b.group !== 'company' ? Math.round(Math.hypot(q.x - b.x, q.z - b.z)) : 0, bid: b.building, bid2: d ? d.bid : p ? p.bid : b.building, taken: d ? (places.find((q) => q.doors.some((e) => Math.hypot(e.x - d.x, e.z - d.z) < 12)) || {}).id || '' : '' });
      }
      return out;
    });
    for (const q of r) { if (q.group === 'company') { console.log(`${q.how ? '·' : '○'} חברה: ${q.name} — ${q.how || 'אין פנים משלה'}`); continue; } ok(`${q.name} (${q.id})`, !q.taken && !!q.how && q.bid === q.bid2 && q.off < 14, `${q.how || 'אין פנים'}${q.taken ? ' · הדלת של ' + q.taken + ' חוסמת אותה' : ''}${q.bid !== q.bid2 ? ` · בניין ${q.bid2}, ובכלכלה ${q.bid}` : ''}${q.off ? ` · ${q.off} מ' מהדלת שבכלכלה` : ''}`); }
    ok('132 נכסים (בלי החברות)', r.filter((q) => q.group !== 'company').length === 132, String(r.filter((q) => q.group !== 'company').length));
  }
  if (PART === 'deal') {
    await page.evaluate(() => { window.__H.E().add(500000, 'test'); window.__TC3D.emit('story:chapter', { chapter: 6 }); });
    for (const id of ['apt_w12a', 'off_sq6'].filter((q) => !ONLY || ONLY.test(q))) {
      const r = await page.evaluate(async (id) => {
        const T = window.__TC3D, { R, E, till, nap } = window.__H, p = R().bizProps().find((q) => q.econ === id), o = {};
        const at = () => { const a = R().actions().find((q) => q.id === p.id + '_deal'); R().walkTo(a.x, a.z, 0, p.storey); T.stepOnly(3); return a; };
        const pick = async (re) => { return R().choose(re); };
        o.enter = await R().enter(p.place, { force: true }); o.view = R().views().shots().some((s) => s.id === p.place);
        const start = async (re) => { at(); R().run(p.id + '_deal'); const l = await pick(re); await nap(100); await till(() => R().state() === 'out', 6000); const back = await till(() => R().state() === 'in' && R().pos() && R().pos().storey === p.storey, 40000); return { l, back }; };
        o.tris0 = R().stats().tris; o.why = E().whyNot(id);
        o.buy = await start(/^לקנות/); o.own = E().own(id); o.people = R().stats().people.total;
        o.up1 = await start(/^לשדרג/); o.l1 = E().level(id); o.tris1 = R().stats().tris; o.up2 = await start(/^לשדרג/); o.l2 = E().level(id); o.tris2 = R().stats().tris;
        at(); R().run(p.id + '_deal'); o.none = await pick(/^לשדרג/); o.err = R().err();
        R().exit(); await till(() => R().state() === 'out', 6000); return o;
      }, id);
      ok(id + ' · נכנסים, ורואים את העיר מהחלון', r.enter && r.view); ok(id + ' · קונים מבפנים וחוזרים לאותה קומה', r.buy.back && r.own, JSON.stringify(r.buy) + (r.why ? ' ' + r.why : ''));
      ok(id + ' · שני שדרוגים, והמבנה משתנה', r.l1 === 2 && r.l2 === 3 && r.tris0 !== r.tris1 && r.tris1 !== r.tris2, `משולשים ${r.tris0} ← ${r.tris1} ← ${r.tris2}`); ok(id + ' · ברמה העליונה אין עוד שדרוג', r.none === null && !r.err, r.err || '');
    }
    if (!ONLY || ONLY.test('shop')) {
      const r = await page.evaluate(async () => { const { I, E, till } = window.__H, o = {}; o.a = await I().enter('books'); await till(() => I().inside()); o.t0 = I().stats().tris; o.b = E().buyBusiness('books'); o.u = E().upgradeBusiness('books'); o.back = await till(() => I().inside() && I().stats().tris !== o.t0, 40000); o.t1 = I().stats().tris; I().exit(); await till(() => I().state() === 'out', 6000); return o; });
      ok('חנות: שדרוג תוך כדי ביקור בונה אותה מחדש', r.a && r.b && r.u && r.back, JSON.stringify(r));
    }
  }
  if (PART === 'levels') {
    const kinds = (await page.evaluate(() => window.__H.I().kinds())).filter((k) => !ONLY || ONLY.test(k));
    for (const id of kinds) {
      const r = await page.evaluate(async (id) => {
        const { I, till } = window.__H, out = [];
        for (const L of [0, 1, 2]) {
          I().level(L); const en = await I().enter(id); if (!en) { out.push({ L, en }); continue; } await till(() => I().inside());
          const p0 = I().pos(), spawn = !I().blocked(p0.x, p0.z), s = 0.2, seen = new Set(), q = [[p0.x, p0.z]], K = (x, z) => Math.round(x / s) + ',' + Math.round(z / s), acts = I().actions(), hit = new Set();
          while (q.length) { const [x, z] = q.pop(); for (const a of acts) if (Math.hypot(a.x - x, a.z - z) < a.r) hit.add(a.id + a.x.toFixed(1)); for (const [dx, dz] of [[s, 0], [-s, 0], [0, s], [0, -s]]) { const X = x + dx, Z = z + dz, k = K(X, Z); if (seen.has(k) || Math.abs(X) > 14 || Z < 0.3 || Z > 30) continue; seen.add(k); if (!I().blocked(X, Z)) q.push([X, Z]); } }
          out.push({ L, en, tris: I().stats().tris, area: seen.size, acts: acts.length, hit: hit.size, spawn }); I().exit(); await till(() => I().state() === 'out', 6000);
        }
        I().level(null); return out;
      }, id);
      ok(`${id} · 3 רמות, ומגיעים לכל נקודת F`, r.every((q) => q.en && q.spawn && q.acts > 0 && q.hit === q.acts) && r[1].tris > r[0].tris && r[2].tris > r[1].tris, r.map((q) => `${q.tris}△ ${q.hit}/${q.acts}${q.spawn ? '' : ' · עומדים בתוך רהיט'}`).join(' · '));
    }
  }
  ok('בלי שגיאות', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) { fail++; console.log('✗', e.message); } finally { await browser.close(); await server.close(); }
console.log(`${pass}/${pass + fail}`); process.exitCode = fail ? 1 : 0;

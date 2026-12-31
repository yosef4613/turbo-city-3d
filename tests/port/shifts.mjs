#!/usr/bin/env node
// בדיקת המשמרות בנמל (missions/jobs/port.js + systems/port/shift.js), בדפדפן אמיתי, כמו שחקן:
//   haul — עולים על המשאית, עוצרים על הסימון, מנוף החצר מעמיס את המכולה שבהזמנה, נוסעים ליעד, פורקים וחוזרים;
//   count — הולכים לכל מכולה שברשימה, F, ודוח ליעקב; וגם שלוש טעויות;  fork — נוהגים במקשים, שיניים, 3 משטחים;
//   crane — סולם, תא, מקשים בלבד: 3 הרמות אמיתיות (מנוף חצר ועגורן רציף).  ובכל משמרת: ביטול באמצע, סיבוב שני, ושמירה/טעינה.
// נסיעות ארוכות — הצבה ביעד (teleport). הפנקס נבדק אחרי כל משמרת: אף מכולה לא אבדה, אין נעילות ואין מנוף תקוע.
// צריך dist בנוי (או TC3D_DIST). שימוש: node tests/port/shifts.mjs [--only haul,heavy,count,fork,crane] [--shots <dir>] [--no-shots]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ONLY = arg('--only', 'haul,heavy,count,fork,crane').split(',');
const SHOTS = process.argv.includes('--no-shots') ? null : path.resolve(arg('--shots', path.join(os.tmpdir(), 'tc3d_shots', 'shifts')));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const ok = (c, msg, info = '') => { console.log((c ? '✓ ' : '✗ ') + msg + (info ? ' — ' + info : '')); if (!c) fails++; };
const errs = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); else if (m.type() === 'warning' && !/GL Driver|KHR_/.test(m.text())) console.log('אזהרה: ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => errs.push(e.stack || e.message));
await page.goto(`${server.url}?test&seed=${arg('--seed', '3')}&tod=${arg('--tod', '11')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const ev = (f, a) => page.evaluate(f, a);
const shot = async (name) => { if (!SHOTS) return; await ev(() => { window.__TC3D.step(2); window.__TC3D.render(); }); await page.waitForTimeout(500); await ev(() => window.__TC3D.render()); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); };

await ev(() => {
  const T = window.__TC3D, A = (n) => T.api(n), I = T.input;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const H = window.__S = {
    T, A, ax: {},
    s: () => window.__TC3D_SHIFT(),
    act: () => A('missions').active(),
    // מקשים וירטואליים: רק מה שהשתנה
    keys(o) { for (const k of ['up', 'down', 'left', 'right', 'boost', 'handbrake']) { const w = !!o[k]; if (w !== !!H.ax[k]) { H.ax[k] = w; if (w) I.hold(k); else I.release(k); } } },
    // צעדים בלי ציור (מהיר); פריים אחד לכל שנייה בערך, כי חלק מהדברים קורים ב-frame
    st(n) { for (; n > 0; n -= 30) { T.engine.loop.step(Math.min(30, n), false); if ((H.fr = (H.fr || 0) + 1) % 4 === 0) T.render(); } },
    tap(k) { I.hold(k); H.st(1); I.release(k); H.st(1); },
    until(fn, sec = 60, n = 6) { for (let t = 0; t < sec * 60; t += n) { if (fn()) return true; T.engine.loop.step(n, false); if (t % 60 < n) T.render(); } return !!fn(); },
    port: () => T.state().traffic.transit.harbor,
    sim: () => H._sim || (H._sim = A('traffic').transit().port ? A('traffic').transit().port.sim : null),
    begin(kind) {
      const M = A('missions'), P = A('player');
      if (P.vehicle()) { P.exit(); H.st(90); }
      T.setTime(11);
      if (!M.startJob('port')) return 'startJob';
      H.st(10);
      const d = H.s().desk;
      P.teleport(d.x + 3, d.z + 1.5, 0);
      let asked = null;
      for (let i = 0; i < 900 && !H.s().kind; i++) {
        H.st(6);
        const el = document.querySelector('.choice.on');
        if (el && !asked) { asked = [...el.querySelectorAll('button')].map((b) => b.textContent); const k = { haul: 'הובלה', count: 'ספירה', fork: 'מלגזה', crane: 'מנוף', heavy: 'הובלה כבדה' }[kind]; const b = [...el.querySelectorAll('button')].find((q) => q.textContent.includes(k)); if (!b) return 'אין אפשרות: ' + asked.join('|'); b.click(); }
      }
      return H.s().kind === kind ? asked : 'kind ' + H.s().kind;
    },
    // הליכה במקשים אל נקודה (המצלמה מסובבת אל היעד)
    walk(x, z, r = 0.8, sec = 40) {
      const P = A('player');
      const done = H.until(() => { const p = P.position(), d = Math.hypot(x - p.x, z - p.z); if (d < r || P.mode() !== 'foot') return true; P.view(Math.atan2(x - p.x, -(z - p.z)), -0.2); H.keys({ up: 1, boost: d > 6 }); return false; }, sec, 3);
      H.keys({});
      return done;
    },
    rank(pay) { T.emit('job:completed', { job: 'port', pay, id: 'job:port' }); return (A('economy').jobs().find((j) => j.id === 'port') || {}).rank; },
    money: () => A('economy').money(),
    // בריאות הפנקס: אף מנוף לא ידני, אין נעילות תלויות, כל מכולה בערימה במקום שלה
    health() {
      const sim = window.__TC3D_PORT(), out = [];
      for (const c of [...sim.rtg, ...sim.sts]) if (c.manual || c.open) out.push('מנוף ידני ' + c.kind + c.k);
      for (const r of sim.S.cells) for (const c of r) { if (c.rsv < 0) out.push('rsv'); c.us.forEach((u, i) => { if (Math.abs(u.y - sim.cellY(c, i)) > 0.05 || u.cell !== c) out.push('ערימה ' + c.b + '/' + c.k); }); }
      for (const u of sim.S.units) if (u.truck && u.truck.id === 'player') out.push('מכולה על המשאית של השחקן');
      return out;
    },
    // כל הנעילות משתחררות כשהתורים מתרוקנים (המנופים ממשיכים לעבוד)
    locks() { const sim = window.__TC3D_PORT(); let n = 0; for (const r of sim.S.cells) for (const c of r) if (c.lock) n++; return n; },
    tools: () => A('vehicles').list().filter((v) => v.type === 'micro' && v.driver !== 'ai' && !v.parked || (/^(conttruck|semi)$/.test(v.type) && v.driver !== 'ai')).map((v) => v.type + '/' + v.driver),
    laneFree: (z) => !H.port().road.some((t) => t.mode === 'port' && Math.abs(t.x - 1241.5) < 6 && t.z > z - 14 && t.z < z + 60),
    wrap,
  };
  T.step(60);
  for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14', 'm15', 'm16']) A('missions').start(id, { force: true }) && A('missions').complete();
  A('missions')._comms.reset(); // 16 משימות שהושלמו בכוח — בלי תור השורות שלהן
  A('render').setQuality && A('render').setQuality('low');
  T.setTime(11);
  H.st(600);
});
// מסך הבחירה הגדול נטען בפעם הראשונה ברקע (קובצי המראה): מחכים לו פעם אחת, ומכאן הכפתורים קיימים מיד
await ev(() => window.__TC3D.api('ui').choice('port:warm', 'חימום', ['אחת', 'שתיים', 'שלוש', 'ארבע']));
await page.waitForFunction(() => document.querySelector('.choice [data-opt], .choice .opts button'), null, { timeout: 60000, polling: 100 });
await ev(() => window.__TC3D.api('ui').closeChoice('port:warm'));
{
  const j = await ev(() => window.__TC3D.api('missions').jobs().find((x) => x.id === 'port'));
  ok(j && j.available, 'העבודה "משמרת בנמל" ברשימה ופתוחה אחרי m16', JSON.stringify(j));
}
{ // יחד עם הקריירות (מחסן, לוגיסטיקה…): בלי כפילות ברשימה, ו-F ליד יעקב פותח את המשמרת ולא מקום אחר
  const r = await ev(() => {
    const H = window.__S, T = H.T, P = H.A('player'), ids = T.api('missions').jobs().map((j) => j.id), names = T.api('missions').jobs().map((j) => j.name);
    if (P.vehicle()) { H.tap('use'); H.st(150); }
    P.teleport(1402, 2793, 0); H.st(200);
    const place = T.api('ui').placeNear && T.api('ui').placeNear();
    return { ids, dup: ids.length - new Set(ids).size + names.length - new Set(names).size, place: place && (place.name || place) };
  });
  ok(!r.dup && ['port', 'warehouse', 'logistics', 'ground'].every((k) => r.ids.includes(k)), 'משמרת בנמל והקריירות ברשימה אחת, בלי כפילות', r.ids.join(','));
  ok(/משמרת בנמל/.test(JSON.stringify(r.place)), 'ליד יעקב: F — משמרת בנמל', JSON.stringify(r.place));
}
const health = async (what) => { const h = await ev(() => ({ h: window.__S.health(), t: window.__S.tools(), hid: window.__TC3D.api('player').hidden(), ctl: window.__TC3D.api('player').controlEnabled(), cut: !!window.__TC3D.api('player').cutNow() })); ok(!h.h.length && !h.hid && h.ctl && !h.cut, `אחרי ${what}: הפנקס תקין, השליטה והמצלמה חזרו`, JSON.stringify(h)); return h; };
const paid = async (m0, what) => { const r = await ev(() => ({ m: window.__S.money(), a: window.__S.act(), e: window.__TC3D.events(200).filter((e) => e.type === 'mission:completed').map((e) => e.payload.id).pop() })); ok(!r.a && r.m > m0 && r.e === 'job:port', `${what}: הושלמה ושולמה`, `₪${r.m - m0}`); };

// ---------- הובלה ----------
async function haul(round, kind = 'haul') {
  const m0 = await ev(() => window.__S.money());
  const b = await ev((k) => window.__S.begin(k), kind);
  ok(Array.isArray(b), 'הובלה: יעקב שואל איזו משמרת, ובוחרים', JSON.stringify(b));
  const a = await ev(async () => {
    const H = window.__S, V = H.A('vehicles'), P = H.A('player'), out = {};
    H.until(() => H.s().num, 20);
    out.s = H.s();
    const v = V.get(out.s.vid);
    out.type = v.type;
    P.teleport(v.x + Math.cos(v.heading) * -2.2, v.z - Math.sin(v.heading) * 2.2, 0); H.st(5);
    H.tap('use');
    out.in = H.until(() => H.s().sub === 'lane', 15);
    H.st(60);
    return out;
  });
  ok(a.in && a.type === (kind === 'heavy' ? 'semi' : 'conttruck') && a.s.num, 'עולים (E) על משאית המכולות; ההזמנה היא מכולה מהערימה', `${a.s.num} → ${a.s.dest}`);
  if (round === 1) await shot('haul_1_truck');
  const l = await ev(() => {
    const H = window.__S, V = H.A('vehicles'), s = H.s(), q = s.stop, sim = window.__TC3D_PORT(), out = {};
    const f0 = sim.find(s.num); out.stage0 = f0.u.stage;
    out.clear = H.until(() => H.laneFree(q.z), 120, 20); // משאית אחרת בנתיב — מחכים שתצא
    V.teleport(s.vid, { x: q.x, z: q.z + 26, heading: 0 }); H.st(20);
    out.asked = H.until(() => H.s().loading, 5);
    // נכנסים לסימון במקשים
    H.until(() => { const v = V.get(s.vid), d = v.z - q.z; H.keys({ up: d > 6 ? v.speed < 5 : d > 0.4 && v.speed < 1.4, down: d < 7 && v.speed > Math.max(1.2, d * 0.7) }); return d < 0.6 && Math.abs(v.speed) < 0.2; }, 30, 2);
    H.keys({ handbrake: 1 }); H.st(30); H.keys({});
    const v = V.get(s.vid); out.at = [v.x - q.x, v.z - q.z].map((x) => +x.toFixed(2)); out.obj = H.act().objective;
    return out;
  });
  ok(l.asked && l.stage0 === 'stack', 'המנוף הוזמן כשהמשאית התקרבה; המכולה בערימה', JSON.stringify(l));
  if (round === 1) { await ev(() => { const H = window.__S, sim = window.__TC3D_PORT(); H.until(() => { const c = sim.rtg.find((q) => q.cargo && q.cargo.stage === 'rtg' && q.cargo.boxes[0].num === H.s().num); return c && c.ph === 5 && c.y < 10; }, 90, 6); }); await shot('haul_2_load'); }
  const g = await ev(() => { const H = window.__S, r = H.until(() => H.s().cargo, 120); const n = H.s().cargo; H.until(() => H.s().sub === 'go', 10); return { r, n, num: H.s().num, sub: H.s().sub, obj: H.act().objective, tg: H.act().target }; });
  ok(g.r && g.n === g.num, 'אותה מכולה מההזמנה על המשאית של השחקן', JSON.stringify(g));
  if (round === 1) await shot('haul_3_loaded');
  const u = await ev(() => {
    const H = window.__S, V = H.A('vehicles'), s = H.s(), q = s.drop, out = {};
    const f = { x: Math.sin(q.h), z: -Math.cos(q.h) };
    V.teleport(s.vid, { x: q.x - f.x * 30, z: q.z - f.z * 30, heading: q.h }); H.st(240);
    out.far = H.act().objective; out.cargo = H.s().cargo;
    H._drive = () => { const v = V.get(s.vid), d = (q.x - v.x) * f.x + (q.z - v.z) * f.z, la = -(v.x - q.x) * f.z + (v.z - q.z) * f.x, e = H.wrap(q.h - v.heading) - la * 0.12; H.keys({ up: d > 6 ? v.speed < 5 : d > 0.4 && v.speed < 1.4, down: d < 7 && v.speed > Math.max(1.2, d * 0.7), right: e > 0.03, left: e < -0.03 }); return d < 0.6 && Math.abs(v.speed) < 0.25; };
    out.there = H.until(H._drive, 40, 2); H.keys({ handbrake: 1 }); H.st(20); H.keys({});
    out.unload = H.until(() => H.s().sub === 'unload', 60);
    out.obj = H.act().objective;
    return out;
  });
  ok(u.cargo === g.num && u.unload, 'ביעד: עוצרים על הסימון והפריקה מתחילה', JSON.stringify(u));
  if (round === 1) { await ev(() => window.__S.st(60 * 7)); await shot('haul_4_unload_a'); await ev(() => window.__S.st(60 * 4)); await shot('haul_5_unload_b'); }
  const e = await ev(() => { const H = window.__S, r = H.until(() => H.s().sub === 'back', 40), s = H.s(); const cargo = s.cargo; H.A('vehicles').teleport(s.vid, { x: s.park.x, z: s.park.z, heading: s.park.h }); H.until(() => !H.act(), 10); H.st(120); return { r, cargo, mode: H.A('player').mode() }; });
  ok(e.r && !e.cargo && e.mode === 'foot', 'המכולה ירדה, חוזרים לשער ויורדים מהמשאית');
  await paid(m0, 'הובלה, סיבוב ' + round);
  const h = await health('הובלה');
  ok(!h.t.length, 'בלי משאית יתומה', JSON.stringify(h.t));
}
if (ONLY.includes('heavy')) { // ראש תורן, נגרר ומכולת 40 — מדרגה 4
  const r = await ev(() => { let r = 1; for (let i = 0; i < 60 && r < 4; i++) r = window.__S.rank(900); return r; }); ok(r >= 4, 'דרגה 4 פותחת הובלה כבדה', r);
  await haul(3, 'heavy');
}
if (ONLY.includes('haul')) {
  await haul(1);
  // ביטול בשלושה רגעים: לפני ההעמסה, כשהמכולה באוויר, ועם מכולה על המשאית
  for (const at of ['order', 'air', 'cargo']) {
    const r = await ev((at) => {
      const H = window.__S, V = H.A('vehicles'), P = H.A('player'), sim = window.__TC3D_PORT(), out = { b: H.begin('haul') };
      H.until(() => H.s().num, 20);
      const s = H.s(), v = V.get(s.vid);
      P.teleport(v.x + Math.cos(v.heading) * -2.2, v.z - Math.sin(v.heading) * 2.2, 0); H.st(5); H.tap('use'); H.until(() => H.s().sub === 'lane', 15); H.until(() => H.T.state().player.state === 'drive', 12, 30);
      if (at !== 'order') {
        H.until(() => H.laneFree(s.stop.z), 120, 20); V.teleport(s.vid, { x: s.stop.x, z: s.stop.z, heading: 0 }); H.keys({ handbrake: 1 });
        out.reached = H.until(() => (at === 'air' ? sim.rtg.some((c) => c.cargo && c.cargo.boxes[0].num === s.num && c.ph === 5) : H.s().cargo), 120, 4); H.keys({});
      }
      H.A('missions').abort(); H.st(30);
      out.act = H.act(); out.stage = (sim.find(s.num) || { u: { stage: 'נעלמה' } }).u.stage;
      H.until(() => !sim.rtg.some((c) => c.cargo && c.cargo.boxes[0].num === s.num), 60);
      out.after = (sim.find(s.num) || { u: { stage: 'נעלמה' } }).u.stage;
      // יורדים ומתרחקים — המשאית נעלמת
      if (P.vehicle()) { H.tap('use'); H.st(120); } const p = P.position(); P.teleport(p.x + 60, p.z, 0); for (let i = 0; i < 12; i++) { H.st(15); H.T.render(); }
      out.tools = H.tools(); return out;
    }, at);
    ok(!r.act && !r.tools.length && (at === 'cargo' || r.after === 'stack'), `ביטול הובלה (${{ order: 'לפני ההעמסה', air: 'המכולה באוויר', cargo: 'עם מכולה על המשאית' }[at]}): המכולה ${r.after === 'stack' ? 'חזרה לערימה' : r.after}, המשאית סולקה`, JSON.stringify(r));
    await health('ביטול');
  }
  await haul(2);
}

// ---------- ספירה ----------
if (ONLY.includes('count')) {
  for (const round of [1, 2]) {
    const m0 = await ev(() => window.__S.money());
    const b = await ev(() => window.__S.begin('count'));
    ok(Array.isArray(b), `ספירה, סיבוב ${round}: מתחילה`);
    const n = await ev(() => window.__S.s().list.length);
    ok(n >= 4 && n <= 6, 'רשימה של 4–6 מכולות', String(n));
    for (let i = 0; i < n; i++) {
      const r = await ev((i) => {
        const H = window.__S, P = H.A('player'), q = H.s().list[i], x = q.x + q.side * 4.2;
        P.teleport(x, q.z + 3, 0); H.st(3);
        H.walk(x, q.z, 0.4, 8);
        for (let k = 0; k < 14; k++) { P.view(q.side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.02); H.st(4); H.T.render(); }
        return { hot: H.s().hot, num: q.num, obj: H.act().objective };
      }, i);
      if (i === 1 && round === 1) await shot('count_1_aim');
      const g = await ev((i) => { const H = window.__S; H.tap('action'); H.st(4); return H.s().list[i].got; }, i);
      if (r.hot !== r.num || !g) ok(false, 'מסתכלים על המכולה הנכונה ונספרה', JSON.stringify({ r, g }));
      if (i === 1 && round === 1) await shot('count_2_got');
    }
    const e = await ev(() => { const H = window.__S, P = H.A('player'), d = H.s().desk; H.until(() => H.s().sub === 'report', 3); P.teleport(d.x + 2, d.z + 1, 0); H.st(10); const obj = H.act().objective; H.tap('action'); H.st(30); return obj; });
    ok(/דוח/.test(e), 'כל המכולות נמצאו — חוזרים ליעקב', e);
    await paid(m0, 'ספירה, סיבוב ' + round);
    await health('ספירה');
  }
  const f = await ev(() => {
    const H = window.__S, P = H.A('player'), sim = window.__TC3D_PORT(), m0 = H.money();
    H.begin('count');
    const want = H.s().list.map((q) => q.num), wrong = [];
    for (const r of sim.S.cells) for (const c of r) if (c.k === 3 && wrong.length < 3 && c.us[0] && !c.us[0].boxes.some((b) => want.includes(b.num))) wrong.push(c);
    const errs = [];
    for (const c of wrong) { P.teleport(c.x + 4.2, c.z + 1.5, -Math.PI / 2); for (let k = 0; k < 14; k++) { P.view(-Math.PI / 2, 0); H.st(4); H.T.render(); } H.tap('action'); H.st(4); errs.push(H.s().err); }
    H.st(30);
    return { errs, act: H.act(), ev: H.T.events(100).filter((e) => e.type === 'mission:failed').pop(), fine: m0 - H.money() };
  });
  ok(!f.act && f.fine === 90 && f.ev, 'שלוש טעויות: קנס 30 על כל אחת, והמשמרת נסגרת', JSON.stringify(f));
  await ev(() => { const H = window.__S; H.T.api('ui').closeChoice('missions:retry'); H.begin('count'); H.st(30); H.A('missions').abort(); H.st(20); });
  await health('ביטול ספירה');
}

// ---------- דרגות ----------
if (ONLY.includes('fork') || ONLY.includes('crane')) {
  const b = await ev(() => { const H = window.__S; const r = H.begin('crane'); H.A('missions').abort(); H.st(10); return r; });
  if (typeof b === 'string') ok(/אין אפשרות/.test(b), 'בדרגה 1 אין מלגזה ומנוף', b);
  const rk = await ev((pay) => window.__S.rank(pay), +arg('--pay', 9200));
  ok(rk >= 3, 'דרגה 3 בעבודת הנמל', String(rk));
}

// ---------- מלגזה ----------
if (ONLY.includes('fork')) {
  // נהג במקשים: מיישרים מול המשטח ממרחק, נכנסים לאט, F, יוצאים אחורה, נוסעים אל הסימון, F, אחורה
  await ev(() => {
    const H = window.__S;
    H.f = () => H.s();
    const stop = () => { H.keys({ handbrake: 1 }); H.until(() => Math.abs(H.f().speed) < 0.05, 4, 2); H.keys({}); };
    // קדימה אל נקודה (רק כדי להגיע לקו); ואז לאורך קו ישר (x, z, h) עד המרחק stop מהנקודה
    // מקשי ההגה לפי הסטייה פחות קצב הסיבוב (הגלגלים האחוריים מגיבים באיחור)
    let ph = 0; const turn = (e, n) => { const h = H.f().h, w = H.wrap(h - ph) / (n / 60); ph = h; return Math.abs(w) < 6 ? e - w * 0.3 : e; };
    let still = 0, back = 0, side = 0; // נתקע (8 שנ' קדימה בלי לזוז; פחות מזה — לפעמים הוא מחליק לאורך המכשול ועובר) — אחורה בסיבוב, כל פעם לצד אחר, ומנסה שוב
    H.go = (x, z, r = 0.8, sec = 70) => { still = back = 0; const ok = H.until(() => { const f = H.f(), dx = x - f.x, dz = z - f.z, e = turn(H.wrap(Math.atan2(dx, -dz) - f.h), 2); if (Math.hypot(dx, dz) < r) return true; if (back > 0) { back--; H.keys(side % 2 ? { down: 1, right: 1 } : { down: 1, left: 1 }); return false; } still = Math.abs(f.speed) < 0.05 ? still + 1 : 0; if (still > 240) { still = 0; back = 70; side++; } H.keys({ up: Math.abs(f.speed) < 2 || Math.abs(e) < 0.3, right: e > 0.05, left: e < -0.05 }); return false; }, sec, 2); return ok; };
    // לאורך הקו; לא מיושרים כשכבר קרובים — חוזרים אחורה תוך כדי יישור ומנסים שוב, כמו נהג
    H.line = (x, z, h, stop_, sec = 90) => {
      const fx = Math.sin(h), fz = -Math.cos(h); let rev = false;
      const ok = H.until(() => {
        const f = H.f(), al = (x - f.x) * fx + (z - f.z) * fz, la = (f.x - x) * -fz + (f.z - z) * fx, dh = H.wrap(h - f.h);
        if (al <= stop_ && !rev) return true;
        if (!rev && al < 4.4 && (Math.abs(la) > 0.2 || Math.abs(dh) > 0.2)) rev = true;
        if (rev && al > 9) rev = false;
        const e0 = turn(rev ? dh + Math.max(-0.4, Math.min(0.4, la * 0.4)) : dh - Math.max(-0.6, Math.min(0.6, la * 0.7)), 1), e = rev ? -e0 : e0, v = al - stop_ > 3 ? 1.9 : 0.75;
        H.keys(rev ? { down: 1, right: e > 0.03, left: e < -0.03 } : { up: f.speed < v, right: e > 0.03, left: e < -0.03 }); return false;
      }, sec, 1); stop(); return ok;
    };
    H.back = (m) => { const f0 = H.f(); H.until(() => { const f = H.f(); H.keys({ down: 1 }); return Math.hypot(f.x - f0.x, f.z - f0.z) > m; }, 14, 2); stop(); };
  });
  // ‎--rounds 8 --pay 60000: אותה משמרת 8 פעמים, בדרגה הגבוהה (4 משטחים), כל פעם מרגע התחלה אחר — האם הכשל אמיתי או נהיגה של סנטימטרים
  for (let round = 1; round <= +arg('--rounds', 2); round++) {
    if (process.argv.includes('--rounds')) await ev((k) => { const H = window.__S; if (H.act()) H.A('missions').abort(); H.st(120 + k); }, round);
    const m0 = await ev(() => window.__S.money());
    const b = await ev(() => { const H = window.__S, r = H.begin('fork'), P = H.A('player'), s = H.s(); if (!Array.isArray(r)) return r; P.teleport(s.x - 6, s.z + 3, 0); H.st(5); H.walk(s.x - 1.2, s.z + 1.5, 0.9, 10); H.tap('use'); H.until(() => H.s().inside, 12); H.st(130); return { in: H.s().inside, obj: H.act().objective }; });
    ok(b && b.in, `מלגזה, סיבוב ${round}: עולים עליה ב-E`, JSON.stringify(b));
    if (round === 1) await shot('fork_1_seat');
    for (let i = 0; i < 4; i++) { // מדרגה 4 — ארבעה משטחים
      if (!(await ev(() => !!(window.__S.act() && window.__S.s().next)))) break;
      const r = await ev(() => {
        const H = window.__S, q = H.s().next, fx = Math.sin(q.h), fz = -Math.cos(q.h);
        const a = H.go(q.x - fx * 10, q.z - fz * 10), b = H.line(q.x, q.z, q.h, 1.86); H.st(6);
        return { a, b, hint: H.s().hint };
      });
      if (round === 1 && i === 0) await shot('fork_2_in');
      const g = await ev(() => { const H = window.__S; H.tap('action'); H.until(() => !H.s().busy, 5); return H.s().load; });
      if (!g) { ok(false, 'השיניים הרימו את המשטח', JSON.stringify({ r, s: await ev(() => window.__S.s()) })); break; }
      if (round === 1 && i === 0) await shot('fork_3_up');
      const d = await ev(() => {
        const H = window.__S; H.back(3);
        const q = H.s().drop, h = q.h, fx = Math.sin(h), fz = -Math.cos(h);
        const a = H.go(q.x - fx * 11, q.z - fz * 11, 1.2), b = H.line(q.x, q.z, h, 1.86); H.st(6);
        return { a, b, hint: H.s().hint };
      });
      if (round === 1 && i === 0) await shot('fork_4_drop');
      const n = await ev(() => { const H = window.__S; H.tap('action'); H.until(() => !H.s().busy, 5); H.st(10); const n = H.s().done; if (n < 3) H.back(2.6); return n; });
      if (n !== i + 1) { ok(false, `משטח ${i + 1} הונח על הסימון`, JSON.stringify({ d, s: await ev(() => window.__S.s()) })); break; }
      if (round === 1 && i === 1) await shot('fork_5_two');
    }
    await ev(() => { const H = window.__S; H.keys({}); H.until(() => !H.act(), 6); H.st(120); });
    await paid(m0, 'מלגזה, סיבוב ' + round);
    const h = await health('מלגזה'); ok(!h.t.length, 'המלגזה סולקה, בלי רכב נסתר', JSON.stringify(h.t));
  }
  const c = await ev(() => {
    const H = window.__S, P = H.A('player'), out = {}; H.begin('fork'); let s = H.s();
    P.teleport(s.x - 1.2, s.z + 1.6, 0); H.st(5); H.tap('use'); H.until(() => H.s().inside, 12); H.st(130); H.keys({ up: 1 }); H.st(60); H.keys({});
    // שמירה באמצע המשמרת וטעינה
    const T = H.T; out.saved = T.save('shift'); out.loaded = T.load('shift'); H.st(60); out.act = H.act(); out.foot = P.mode(); out.tools = H.tools(); return out;
  });
  ok(!c.act && c.foot === 'foot' && c.saved && c.loaded && !c.tools.length, 'שמירה באמצע משמרת מלגזה נטענת: יוסף ברגל, בלי כלי נסתר', JSON.stringify(c));
  await health('טעינה');
}

// ---------- מנוף ----------
if (ONLY.includes('crane')) {
  await ev(() => {
    const H = window.__S;
    // מפעיל: קורא רק את מה שהלוח מציג (קדימה/ימינה/כמה למטה) ולוחץ על המקשים
    H.lift = (sec = 150, onLock) => {
      let n0 = H.s().n, locked = false; const log = [];
      const r = H.until(() => {
        const s = H.s(); if (!s || !s.state || s.gone) return true; H.ck = s.craneKind;
        if (s.n > n0) return true;
        const q = s.state; if (!q.job) { H.keys({}); return false; }
        const far = Math.abs(q.f) > 0.28 || Math.abs(q.r) > 0.26, high = s.y > 13.2 || s.kind === 'sts';
        if (q.ok) { H.keys({}); H.st(6); H.tap('action'); if (!locked && H.s().cargo) { locked = true; log.push('lock'); if (onLock) return true; } return false; }
        const top = H.s().k != null && H.travelOf(s);
        if (far && Math.abs(q.f) + Math.abs(q.r) > 1.2) { if (s.y < top - 0.3) H.keys({ boost: 1 }); else H.keys({ up: q.f > 0.35, down: q.f < -0.35, right: q.r > 0.35, left: q.r < -0.35 }); return false; }
        H.keys({ up: q.f > 0.35, down: q.f < -0.35, right: q.r > 0.35, left: q.r < -0.35, handbrake: q.al && q.ready && q.dy > 0.05 }); void high;
        return false;
      }, sec, 2);
      H.keys({}); return { r, n: H.s() && H.s().n, log, s: H.s() };
    };
    H.travelOf = (s) => { const sim = window.__TC3D_PORT(), c = H.ck === 'sts' ? sim.sts[s.k] : sim.rtg[s.k]; return c.travel; };
H.climb = () => { for (let k = 0; k < 4 && H.s().sub !== 'cab'; k++) { const L = H.s().ladder; H.A('player').teleport(L.x, L.z + 2.2, 0); H.st(10); H.tap('use'); H.until(() => H.s().sub === 'cab', 5, 3); } return H.s().sub === 'cab'; };
  });
  for (const kind of ['rtg', 'sts']) {
    const m0 = await ev(() => window.__S.money());
    const b = await ev((kind) => {
      const H = window.__S, sim = window.__TC3D_PORT(), out = {};
      if (kind === 'sts') out.ship = H.until(() => window.__TC3D_SHIFT.sts() >= 0, 1500, 60);
      window.__TC3D_SHIFT.force = kind;
      out.b = H.begin('crane'); const s = H.s(); H.ck = s.craneKind; out.kind = s.craneKind; out.lad = s.ladder; void sim; return out;
    }, kind);
    ok(Array.isArray(b.b) && b.kind === kind, `מנוף (${kind === 'rtg' ? 'חצר' : 'רציף'}): המשמרת מתחילה`, JSON.stringify(b));
    if (b.kind !== kind) continue;
    const c = await ev(() => { const H = window.__S, s = H.s(); H.ck = s.craneKind; const k = H.ck; const L = s.ladder, P = H.A('player'); P.teleport(L.x, L.z + 7, 0); H.st(4); const L2 = H.s().ladder; H.walk(L2.x, L2.z, 0.5, 14); return { climb: H.until(() => H.s().sub === 'climb', 3, 2), d: H.s() }; });
    ok(c.climb, 'הולכים אל הסולם — ועולים, בלי כפתור', JSON.stringify(c.d.ladder));
    if (kind === 'rtg') { await ev(() => window.__S.st(60)); await shot('crane_0_ladder'); }
    await ev(() => { const H = window.__S; H.until(() => H.s().sub === 'cab', 6, 3); H.until(() => H.s().state.job, 20); H.st(20); });
    await shot(`crane_${kind}_1_cab`);
    // המנוף נתפס באמצע הרמה (עם מכולה על התופסן) — קודם מניחים אותה, ואז בודקים נעילה מההתחלה
    const n0 = await ev(() => { const H = window.__S; if (H.s().cargo) { H.lift(200); H.until(() => H.s().state.job, 20); } return H.s().n; });
    const l = await ev(() => window.__S.lift(200, true));
    ok(l.log.includes('lock'), 'F נועל רק כשהתופסן יושב — והמכולה מהפנקס על התופסן', JSON.stringify({ cargo: l.s.cargo, n: l.n }));
    await ev(() => { const H = window.__S; H.keys({ boost: 1 }); H.st(110); H.keys({}); H.st(5); });
    await shot(`crane_${kind}_2_lift`);
    await ev(() => { const H = window.__S; H.tap('camera'); H.st(8); }); await shot(`crane_${kind}_3_down`);
    await ev(() => { const H = window.__S; H.tap('camera'); H.st(8); }); await shot(`crane_${kind}_4_out`);
    await ev(() => window.__S.tap('camera'));
    const bad = await ev(() => { const H = window.__S, c0 = H.s().cargo; H.tap('action'); return { c0, c1: H.s().cargo }; });
    ok(bad.c0 && bad.c0 === bad.c1, 'F באוויר לא משחרר את המכולה');
    // יורדים באמצע ההרמה, והמנוף ממשיך לבד; חוזרים לתא
    const e = await ev(() => { const H = window.__S, sim = window.__TC3D_PORT(), num = H.s().cargo; H.tap('use'); H.st(20); const c = H.ck === 'sts' ? sim.sts[H.s().k] : sim.rtg[H.s().k]; const out = { sub: H.s().sub, man: c.manual, foot: !H.A('player').hidden() }; const p = H.A('player').position(); H.A('player').teleport(1246, p.z, 0); out.done = H.until(() => !c.cargo || c.cargo.boxes[0].num !== num, 120); out.stage = sim.find(num) && sim.find(num).u.stage; return out; });
    ok(e.foot && e.sub === 'walk' && e.done, 'E באמצע הרמה: יורדים, וכשמתרחקים המנוף מסיים את ההרמה לבד', JSON.stringify(e));
    const c2 = await ev(() => { return window.__S.climb(); });
    ok(c2, 'חוזרים לתא עם E ליד הסולם');
    for (let i = 0; i < 3; i++) { const r = await ev(() => window.__S.lift(260)); if (!r.r || r.n !== n0 + i + 1) { if (await ev(() => window.__S.act())) ok(false, `הרמה ${i + 1}`, JSON.stringify(r)); break; } console.log('  הרמה ' + r.n, r.s && r.s.state && r.s.state.job ? JSON.stringify(r.s.state.job) : ''); if (i === 0) await shot(`crane_${kind}_5_next`); }
    await ev(() => { const H = window.__S; H.until(() => !H.act(), 8); H.st(120); });
    await paid(m0, `מנוף ${kind}`);
    await health('מנוף ' + kind);
  }
  const a = await ev(() => {
    const H = window.__S, sim = window.__TC3D_PORT(), out = {}; window.__TC3D_SHIFT.force = 'rtg'; H.begin('crane'); H.ck = 'rtg';
    out.up = H.climb(); if (H.s().cargo) { H.lift(200); H.until(() => H.s().state.job, 20); } H.lift(200, true); H.keys({ boost: 1 }); H.st(40); H.keys({});
    const s = H.s(), c = sim.rtg[s.k]; out.num = s.cargo;
    H.A('missions').abort(); H.st(10); out.man = c.manual; out.done = H.until(() => !c.cargo, 90); out.stage = sim.find(out.num) && sim.find(out.num).u.stage; H.st(1200); out.moves = c.moves; return out;
  });
  ok(a.num && !a.man && a.done && a.stage !== 'rtg', 'ביטול באמצע הרמה: המנוף חוזר לאוטומט ומניח את המכולה', JSON.stringify(a));
  await health('ביטול מנוף');
  const g = await ev(() => { const H = window.__S, out = {}; H.begin('crane'); H.ck = 'rtg'; const P = H.A('player'); out.up = H.climb(); const T = H.T; out.saved = T.save('shift'); out.loaded = T.load('shift'); H.st(60); out.act = H.act(); out.hid = P.hidden(); return out; });
  ok(!g.act && !g.hid, 'שמירה וטעינה מתוך התא', JSON.stringify(g));
  await health('טעינה מהתא');
}
// הנמל ממשיך לעבוד אחרי הכול
{
  const r = await ev(() => { const H = window.__S, a = H.port().stats; H.st(60 * 150); const b = H.port().stats; return { a, b, locks: H.locks(), h: H.health() }; });
  ok(r.b.stackIn + r.b.stackOut + r.b.sts > r.a.stackIn + r.a.stackOut + r.a.sts && !r.h.length, 'הנמל ממשיך לעבוד לבד אחרי המשמרות', JSON.stringify(r));
}
ok(errs.length === 0, 'אין שגיאות' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
server.close && server.close();
console.log(fails ? `✗ ${fails} כישלונות` : '✓ המשמרות עובדות');
process.exit(fails ? 1 : 0);

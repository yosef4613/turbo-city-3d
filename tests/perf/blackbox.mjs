#!/usr/bin/env node
// תקיעות וקטיעות לפי סיבה (סבב 4, מכונה 47) — הכלי שמריצים לפני כל פרסום.
// משחק אמיתי בזמן אמת (הלולאה, הטיימרים והשמע כמו אצל השחקן — לא צעדים ידניים), באיכות low, עם האטת מעבד פי 4, 10 דקות:
// נסיעה בכל העיר, החלפת תחנות, משימה עם דיבור, יציאה וכניסה לרכב, קניון, בית, טלפון ומפה, מרדף, שמירה.
// הקופסה השחורה (src/core/blackbox.js) רושמת, והכלי מדפיס טבלה לפי סיבה ולפי קטע, ונכשל כשעוברים את data/perf/blackbox.json.
//   node tests/perf/blackbox.mjs [--min 10] [--q low] [--rate N] [--json קובץ] [--report] [--no-fail]
//   ‏--only קניון,בית — רק הקטעים האלה (עם --min קצר: לבדוק תיקון בקטע אחד) · ‏--from קובץ — רק הסיכום והתקרות, מריצה שנשמרה ב---json
//   TC3D_DIST — בנייה אחרת (לפני / אחרי). ‏--min 2 — בדיקה מהירה (אותם קטעים, קצרים). התקרות נקבעו לריצה של 10 דקות,
// ולכן בריצה מתחת ל-8 דקות, עם ‎--only, או במכונה עמוסה, הן מודפסות למידע בלבד. יציאה: 0 עבר, 1 מעל התקרה, 2 הריצה נפלה, 3 המכונה עמוסה — לא תקף
// ההאטה מכוילת: פי 4 ביחס למכונת הייחוס של השער (budget.json → calib.refMs), כך שהתוצאה דומה גם במכונה מהירה או איטית יותר.
// מה זה לא בודק: כרטיס מסך (קריאות הציור מבוטלות — אחרת SwiftShader מסתיר את המעבד; קומפילציה והעלאות נשארות), רמקולים אמיתיים,
// ורשת (שידור חי ויוטיוב — מדומים). ההאטה חלה על החוט הראשי בלבד, ולא על חוט השמע.
// ההאטה של הדפדפן עצמה רועשת: שתי ריצות של אותה גרסה נבדלות בקלות ב-20% ויותר. להשוואת לפני/אחרי — שלוש ריצות לכל גרסה, לסירוגין;
// הבדל קטן מזה לא אומר כלום. להשוואת זמן מעבד בלבד: --rate 1 (בלי האטה; יציב יותר).
// דפדפן אחד בכל פעם: לא להריץ במקביל לבדיקה אחרת.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const FROM = arg('--from', null), ONLY = (arg('--only', '') || '').split(',').filter(Boolean);
const SAVED = FROM ? JSON.parse(fs.readFileSync(FROM, 'utf8')) : null;
const MIN = SAVED ? SAVED.min : Number(arg('--min', 10)), Q = arg('--q', 'low'), jsonOut = arg('--json', null);
const LIMIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/blackbox.json'), 'utf8'));
const REF = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perf/budget.json'), 'utf8')).calib || {}).refMs || 0;

const errs = [];
let R, calib, RATE, slow0 = 0, slow1 = 0;
if (SAVED) { R = SAVED; calib = SAVED.calib; RATE = SAVED.rate; slow0 = SAVED.slow0 || 1; slow1 = SAVED.slow1 || slow0; } else {
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => errs.push(e.message));
// הציור עצמו מבוטל; הקומפילציה, ההעלאות וכל ה-JS של three — אמיתיים
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) P[k] = function () {};
  const ge = P.getExtension;
  P.getExtension = function (n) { const e = ge.call(this, n); if (e && n === 'WEBGL_multi_draw' && !e.__off) { e.__off = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) e[k] = function () {}; } return e; };
});
await page.goto(server.url + `?test&run&realidle&keys&kt&nomenu&nosave&rq=${Q}&tod=12&seed=3`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const cdp = await page.context().newCDPSession(page);
// מהירות המכונה: עומס JS קבוע (כמו בשער) בדף ריק נפרד ובלי האטה — חציון של 15. לא בדף המשחק (טעינה וזבל נכנסים למדידה),
// ולא תחת האטה: ההאטה של הדפדפן קופצת פי 2 משנייה לשנייה, ורק לאורך דקות היא מתמצעת
const blank = await browser.newPage(); // הקשר נפרד — דף המשחק נשאר גלוי וממשיך כרגיל
const speed = async () => {
  return blank.evaluate(() => {
    const once = () => { const t0 = performance.now(), a = new Float64Array(4096); let s = 0; for (let k = 0; k < 400; k++) for (let i = 0; i < 4096; i++) { a[i] = Math.sin(i * 0.01 + k) * a[(i * 7) & 4095] + 1; s += a[i]; } return performance.now() - t0 + (s === 0.5 ? 1 : 0); };
    once(); once();
    const r = []; for (let i = 0; i < 15; i++) r.push(once());
    return r.sort((x, y) => x - y)[7];
  });
};
calib = Infinity;
for (let k = 0; k < 4; k++) { calib = Math.min(calib, await speed()); await page.waitForTimeout(700); } // הטוב מ-4: מיד אחרי הטעינה המעבד עוד עסוק
RATE = Number(arg('--rate', 0)) || (REF ? Math.min(8, Math.max(1, 4 * REF / calib)) : 4);
slow0 = calib / REF;
await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
await page.mouse.click(320, 180); // פותח את השמע, כמו שחקן
await page.waitForTimeout(1500);
console.log(`קופסה שחורה — ${MIN} דקות, איכות ${Q}, האטת מעבד פי ${RATE.toFixed(1)} (כיול ${calib.toFixed(0)} מ"ש, ייחוס ${REF})`);

// התסריט רץ בתוך העמוד; כל קטע מקבל חלק מהזמן
const run = page.evaluate(async ({ SEC, ONLY }) => {
  const T = window.__TC3D, A = (id) => T.api(id), P = A('player'), V = A('vehicles'), C = A('city'), W = A('world'), M = A('missions'), I = T.input;
  const bb = T.blackbox, sec = () => performance.now() / 1000, wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const O = window.__BB = { phases: [], stalls: [], audio: [], notes: [], done: false };
  const seenA = new Set(), start0 = performance.now(); let lastT = -1; // לפני התסריט (טעינה, כיול) — לא נספר
  // הקופסה שומרת רק את האחרונות — אוספים הכול
  const grab = () => { const d = bb.data(); for (const s of d.stalls) if (s.t > lastT && s.p0 > start0) O.stalls.push(s); if (d.stalls.length) lastT = Math.max(lastT, d.stalls[d.stalls.length - 1].t); for (const a of d.audio.list) { const k = a.join('|'); if (!seenA.has(k)) { seenA.add(k); O.audio.push(a); } } };
  const timer = setInterval(grab, 1500);
  const t0 = bb.data().playSec;
  const phase = async (name, share, fn) => {
    if (ONLY.length) { if (!ONLY.includes(name)) return; share = 1 / ONLY.length; }
    const s = sec(), end = s + SEC * share; const ph = { name, from: s }; O.phases.push(ph);
    try { await fn(() => sec() < end, end); } catch (e) { O.notes.push(name + ': ' + e.message); }
    I.clear(); while (sec() < end) await wait(0.25);
    ph.to = sec();
  };
  const until = async (f, max) => { const e = sec() + max; while (sec() < e) { if (f()) return true; await wait(0.1); } return !!f(); };
  const ids = ['garage_turbo', 'old_town_market', 'city_square', 'mall', 'hospital', 'airport_terminal', 'port_gate', 'port_containers', 'promenade', 'marina', 'island_bridge', 'hills_lookout', 'garage_turbo'].map((i) => W.poi(i)).filter(Boolean);
  const pts = [];
  for (let i = 0; i + 1 < ids.length; i++) for (const p of C.route({ x: ids[i].x, z: ids[i].z }, { x: ids[i + 1].x, z: ids[i + 1].z }) || []) pts.push([p[0], p[1]]);
  let pi = 0, pos = pts[0].slice();
  async function intoCar() {
    if (P.mode() === 'drive') return true;
    const p = P.position(), vid = V.nearest(p.x, p.z, 120); if (!vid) return false;
    const v = V.get(vid); P.teleport(v.x + 1.2, v.z, v.heading); await wait(0.2); P.enter(vid);
    return until(() => P.mode() === 'drive', 6);
  }
  // נסיעה לאורך מסלולי הכבישים, 25 מ'/שנ' — העולם נבנה ומשתחרר כמו בנסיעה אמיתית
  async function drive(go) {
    if (!await intoCar()) { O.notes.push('אין רכב'); return; }
    let last = sec(); I.hold('up');
    while (go()) {
      await new Promise((r) => requestAnimationFrame(r));
      const t = sec(); let rem = 25 * Math.min(0.25, t - last); last = t;
      while (rem > 0) { const n = pts[(pi + 1) % pts.length], d = Math.hypot(n[0] - pos[0], n[1] - pos[1]); if (d <= rem) { rem -= d; pi = (pi + 1) % pts.length; pos = n.slice(); } else { pos[0] += (n[0] - pos[0]) * rem / d; pos[1] += (n[1] - pos[1]) * rem / d; rem = 0; } }
      const n = pts[(pi + 1) % pts.length], vid = P.vehicle(); if (!vid) break;
      V.teleport(vid, { x: pos[0], z: pos[1], heading: Math.atan2(n[0] - pos[0], -(n[1] - pos[1])) });
    }
    I.clear();
  }
  const calm = () => { try { A('police').clear('perf'); A('police').setWanted(0, 'perf'); } catch (e) { /* */ } };
  await phase('נסיעה 1', 0.22, drive);
  await phase('החלפת תחנות', 0.08, async (go) => { const d = drive(go); while (go()) { await wait(5); A('audio').nextStation(); } await d; A('audio').setStation('kol_turbo'); });
  await phase('ברגל ורכב', 0.06, async (go) => { while (go()) { if (P.mode() === 'drive') { I.tap('use'); await until(() => P.mode() !== 'drive', 5); } I.hold('up'); await wait(3); I.clear(); await intoCar(); await wait(2); } });
  await phase('משימה עם דיבור', 0.12, async (go) => { M.start('m01'); await drive(go); try { M.abort(); } catch (e) { /* */ } });
  await phase('טלפון ומפה', 0.05, async (go) => { const U = A('ui'); while (go()) { U.openPhone(); await wait(1.5); U.closePhone && U.closePhone(); await wait(0.5); I.tap('map'); await wait(1.5); I.tap('map'); await wait(1); } });
  await phase('נסיעה 2', 0.17, drive);
  await phase('קניון', 0.09, async (go) => {
    calm(); if (P.mode() === 'drive') { P.exit(); await until(() => P.mode() !== 'drive', 5); }
    const m = C.mall(), d = m.door(); P.teleport(d.x + 3, d.z + 3, 0); await wait(1); m.enter();
    if (!await until(() => m.inside(), 40)) O.notes.push('הכניסה לקניון לא הסתיימה'); I.hold('up'); while (go()) await wait(0.5); I.clear(); m.exit(); await until(() => !m.inside(), 20);
  });
  await phase('בית', 0.06, async (go) => {
    const H = A('home'), d = H.info().door; P.teleport(d.x, d.z, 0); await wait(1); if (H.enter) H.enter(); else I.tap('action'); // הדלתות נפתחות בהליכה; כאן נכנסים ישר
    if (!await until(() => H.inside(), 30)) O.notes.push('הכניסה הביתה לא הסתיימה'); while (go()) await wait(0.5); H.exit(); await until(() => !H.inside(), 20);
  });
  await phase('מרדף', 0.07, async (go) => { await intoCar(); A('police').setWanted(3, 'mission'); await drive(go); calm(); });
  await phase('שמירה ונסיעה', 0.08, async (go) => { const d = drive(go); while (go()) { await wait(8); T.engine.save.save('auto'); } await d; });
  grab(); clearInterval(timer); O.done = true;
  return { ...O, sum: bb.summary(), report: bb.report(), playSec: bb.data().playSec - t0, flow: T.engine.loop.flow() };
}, { SEC: MIN * 60, ONLY });
R = await run.catch((e) => ({ error: e.message }));
// הזיכרון של ה-JS בסוף, אחרי ניקוי מלא — מה שהמשחק באמת מחזיק
if (!R.error) { await cdp.send('HeapProfiler.collectGarbage').catch(() => {}); R.heapMB = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576)); }
if (!R.error && REF) { // הטוב מ-4, כשהמשחק עצור — דגימה אחת בזמן שהוא רץ פסלה ריצות תקינות
  await page.evaluate(() => window.__TC3D.engine.loop.stop()); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  slow1 = Infinity; for (let k = 0; k < 4; k++) { slow1 = Math.min(slow1, (await speed().catch(() => Infinity)) / REF); await blank.waitForTimeout(700); }
}
await browser.close(); await server.close();
if (R.error) { console.error('✗ הריצה נפלה: ' + R.error); process.exit(2); }
}
// המכונה עמוסה, או שהמהירות שלה השתנתה באמצע — הריצה לא תקפה
const BUSY = !!REF && !argv.includes('--rate') && (slow0 > 1.6 || slow1 > 1.6 || Math.abs(slow1 / slow0 - 1) > 0.3);

// ---------- הסיכום ----------
const mins = R.playSec / 60, r1 = (x) => Math.round(x * 10) / 10;
const { causeName, audioName } = await import('../../src/core/blackbox_report.js');
const pad = (s, n) => String(s).padEnd(n), num = (s, n) => String(s).padStart(n);
const by = new Map();
for (const s of R.stalls) { const b = by.get(s.cause) || { n: 0, ms: 0, max: 0, what: new Map() }; b.n++; b.ms += s.ms; b.max = Math.max(b.max, s.ms); if (s.what) b.what.set(s.what, (b.what.get(s.what) || 0) + 1); by.set(s.cause, b); }
const total = { n: R.stalls.length, ms: R.stalls.reduce((a, s) => a + s.ms, 0), max: Math.max(0, ...R.stalls.map((s) => s.ms)) };
console.log(`\nשוחק ${r1(mins)} דק׳ · ${R.flow.fps} fps · p95 ${R.flow.p95} · p99 ${R.flow.p99} מ"ש (סוף הריצה) · מהירות המכונה מול הייחוס: ${r1(slow0)} בהתחלה, ${r1(slow1)} בסוף${BUSY ? '\n⚠ המכונה עמוסה או שינתה מהירות — הריצה לא תקפה להשוואה. להריץ שוב כשאין שום דבר אחר ברקע.' : ''}`);
console.log(`\nתקיעות מעל 80 מ"ש לפי סיבה\nפעמים  לדקה  סה"כ(שנ׳)  הארוכה(מ"ש)  סיבה`);
for (const [c, b] of [...by].sort((a, b2) => b2[1].ms - a[1].ms)) console.log(`${num(b.n, 6)} ${num(r1(b.n / mins), 5)} ${num(r1(b.ms / 1000), 10)} ${num(b.max, 12)}  ${causeName(c)}${b.what.size ? ' — ' + [...b.what].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([w, n]) => `${w} ×${n}`).join(', ') : ''}`);
console.log(`${num(total.n, 6)} ${num(r1(total.n / mins), 5)} ${num(r1(total.ms / 1000), 10)} ${num(total.max, 12)}  סה"כ`);
console.log('\nלפי קטע\nפעמים  הארוכה(מ"ש)  קטע');
const T0 = R.stalls.length ? R.stalls[0].p1 / 1000 - R.stalls[0].t : 0; // sec של הקופסה → performance.now
for (const p of R.phases) { const l = R.stalls.filter((s) => s.t + T0 >= p.from && s.t + T0 < p.to); p.n = l.length; p.max = Math.max(0, ...l.map((s) => s.ms)); 
  const c = new Map(); for (const s of l) { const k = causeName(s.cause) + (s.cause === 'system' || s.cause === 'build' || s.cause === 'idle' ? ' ' + s.what : ''); c.set(k, (c.get(k) || 0) + 1); }
  console.log(`${num(p.n, 6)} ${num(p.max, 12)}  ${p.name}${c.size ? ' — ' + [...c].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${k} ×${n}`).join(', ') : ''}`); }
const aud = new Map(); for (const [, k, ms, , y] of R.audio) { const key = `${audioName(k)}${y ? ' · ' + y : ''}`; const b = aud.get(key) || { n: 0, ms: 0 }; b.n++; b.ms += ms; aud.set(key, b); }
const au = R.sum.audio;
console.log(`\nשמע (${au.state}, נמדד לפי ${au.src}): נקטע ברמקול ${au.underN} פעמים, ${au.underMs} מ"ש`);
for (const [k, b] of [...aud].sort((a, b2) => b2[1].n - a[1].n)) console.log(`${num(b.n, 6)} ${num(b.ms, 8)} מ"ש  ${k}`);
console.log('\n10 התקיעות הארוכות:');
for (const s of [...R.stalls].sort((a, b) => b.ms - a.ms).slice(0, 10)) console.log(`  ${s.ms} מ"ש · ${causeName(s.cause)}${s.what ? ' ' + s.what : ''} · ${s.w.inside || s.w.place} (${s.w.x},${s.w.z}) · סימ' ${s.sim} פריים ${s.frame} דחויה ${s.idle}${s.idleKey ? ' ' + s.idleKey : ''} מחוץ ${s.gap}${s.sys.length ? ' · ' + s.sys.map((x) => x.join(' ')).join(', ') : ''}${s.mk ? ' · ' + s.mk.join(' ') : ''}${s.dProg > 0 ? ` · +${s.dProg} שיידרים` : ''}${s.gc ? ' · GC' : ''}${s.loaf && s.loaf.top ? ' · ' + s.loaf.top + ' ' + s.loaf.topMs : ''}`);
if (R.notes.length) console.log('\nהערות: ' + R.notes.join(' | '));
if (errs.length) console.log('שגיאות בעמוד: ' + errs.slice(0, 5).join(' | '));
if (argv.includes('--report')) console.log('\n' + R.report);

// ---------- מול התקרה ----------
const cuts = (k) => R.audio.filter((a) => a[1] === k && !['skip', 'station', 'exit-car', 'pause'].includes(a[4])).length; // מה שהשחקן עצמו עצר — לא קטיעה
// 'קצב נמוך קבוע' (כל הפריימים ארוכים) הוא לא תקיעה — נמדד ב-frameMs, זמן הפריים הממוצע
const jump = R.stalls.filter((s) => s.cause !== 'slow');
const val = { over200: R.stalls.filter((s) => s.ms > 200).length, stallsPerMin: r1(jump.length / mins), stallSecPerMin: r1(jump.reduce((a, s) => a + s.ms, 0) / 1000 / mins), over100PerMin: r1(R.stalls.filter((s) => s.ms > 100).length / mins), frameMs: r1(R.playSec * 1000 / R.sum.frames), heapMB: R.heapMB || 0, worstMs: total.max, shaderStalls: (by.get('shader') || { n: 0 }).n, audioUnderruns: au.underN, audioLate: cuts('late'), audioCuts: cuts('voice-cut') + cuts('cut'), pageErrors: SAVED ? SAVED.val.pageErrors : errs.length };
const INFO = MIN < 8 || ONLY.length || BUSY;
const fails = Object.entries(LIMIT.limit || {}).filter(([k, l]) => val[k] > l).map(([k, l]) => `${k}: ${val[k]} > ${l}`);
console.log('\n' + Object.entries(val).map(([k, v]) => `${k} ${v}${LIMIT.limit && LIMIT.limit[k] != null ? ' / ' + LIMIT.limit[k] : ''}`).join(' · '));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ min: MIN, q: Q, rate: RATE, calib, slow0, slow1, busy: BUSY, val, fails, ...R, report: undefined }, null, 1));
if (LIMIT.target) console.log('היעד: ' + Object.entries(LIMIT.target).map(([k, v]) => `${k} ≤${v}${val[k] <= v ? ' ✓' : ''}`).join(' · '));
console.log(fails.length ? `\n${INFO ? '(למידע בלבד — ' + (BUSY ? 'המכונה עמוסה' : 'לא ריצה מלאה') + ') ' : '✗ '}מעל התקרה:\n  ` + fails.join('\n  ') : '\n✓ בתוך התקרה');
process.exit(argv.includes('--no-fail') ? 0 : BUSY ? 3 : fails.length && !INFO ? 1 : 0);

// סיפור צד במקשים: הליכה אמיתית אל הדמות, במדרגות, בדלתות, בחדרים ובמעליות. השיחות מתנגנות בקצב שלהן, וכל כמה שניות מצלמים.
// הנסיעה ברכב מקוצרת: הרכב מועבר אל היעד (הנהיגה נבדקת בסיפור הראשי). שימוש: node tests/review/side_keys.mjs --wt=<worktree> --dist=<dist> --id=clock --path=out --out=<dir>
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path';
import { serve } from '../../tools/serve.mjs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const WT = path.resolve(arg('wt')), OUT = path.resolve(arg('out')), ID = arg('id'), PATH = arg('path', '').split(',').filter(Boolean); fs.mkdirSync(OUT, { recursive: true });
const C = await import(path.join(WT, 'src/shared/clocktower.js'));
const story = JSON.parse(fs.readFileSync(path.join(WT, `data/story/side/${ID}.json`), 'utf8'));
const src = fs.readFileSync(path.join(WT, 'tests/missions/ch34_play.mjs'), 'utf8'), i0 = src.indexOf('const PAGE = `') + 14, BOT = (0, eval)('`' + src.slice(i0, src.indexOf('`;', i0)) + '`');
const server = await serve(path.resolve(arg('dist')), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 960, height: 540 }, page = await browser.newPage({ viewport: SMALL });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
await page.goto(server.url + `?test&nosave&nomenu&rstill&keys&q=low&tod=${story.start.hours ? story.start.hours[0] + 2 : 11}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
await page.addScriptTag({ content: BOT }); await page.addStyleTag({ content: '.mbrief{display:none!important}' });
const ev = (f, a) => page.evaluate(f, a), step = async (n) => { for (let i = 0; i < n; i += 15) await ev(() => window.__TC3D.step(15)); };
let n = 0, tick0 = 0; const notes = [], rows = [];
const T = async () => Math.round((await ev(() => window.__TC3D.state().tick) - tick0) / 60);
const shot = async (name) => { await page.setViewportSize(BIG); await ev(async () => { for (let i = 0; i < 4; i++) { window.__TC3D.step(1); await new Promise((r) => setTimeout(r, 80)); } }); await page.screenshot({ path: path.join(OUT, `${ID}_${PATH.join('-')}_${String(++n).padStart(3, '0')}_${name}.jpg`), type: 'jpeg', quality: 72 }); await page.setViewportSize(SMALL); };
const note = async (t) => { notes.push(t); console.log(`  !! ${await T()} שנ' · ${t}`); await shot('note'); };
const st = () => ev(() => { const G = window.__TC3D, M = G.api('missions'), P = G.api('player'), RM = G.api('city').rooms(), a = M.active(), p = P.position(); return { a, q: a && M._room(), p: { x: p.x, y: p.y, z: p.z }, vid: P.vehicle(), rm: RM.state() === 'in' ? { b: RM.building(), room: RM.room(), pos: RM.pos(), near: RM.near() } : null, state: RM.state(), done: M.isDone(window.__SID), sp: G.api('audio').speaking() }; });
const tap = async (k) => { await ev((k) => { const I = window.__TC3D.input; I.hold(k); window.__TC3D.step(4); I.release(k); window.__TC3D.step(4); }, k); };
const walkTo = async (t, stop = 0.8, max = 2400) => { let s = null, w = 'chunk', left = max; while (w === 'chunk' && left > 0) { const r = await ev(([t, o]) => window.__bot.walk(t, o), [t, { stop, max: 300, st: s, walkOnly: false }]); w = r.why; s = r.st; left -= r.ticks || 300; } return w; };
// מגדל השעון: במדרגות, נקודה אחר נקודה
const FY = C.towerFloorY(), FL = C.towerFlights().flatMap((f) => [[f.a0, f.h0, f.b0], [f.a1, f.h1, f.b1]]), W = FL.map(([a, h, b]) => { const w = C.towerW(a, b); return { x: w[0], y: FY + h, z: w[1] }; });
async function climb(up) {
  const t0 = await T(), L = up ? W : [...W].reverse();
  const s = await st(); let k = 0, bd = 1e9; L.forEach((q, i) => { const d = Math.hypot(q.x - s.p.x, q.z - s.p.z) + Math.abs(q.y - s.p.y) * 3; if (d < bd) { bd = d; k = i; } });
  for (let i = k; i < L.length; i++) { const r = await walkTo(L[i], 0.55, 1500), p = (await st()).p; if (Math.abs(p.y - L[i].y) > 1.6 || r === 'stuck') { await note(`במדרגות: נקודה ${i}/${L.length}, גובה ${p.y.toFixed(1)} במקום ${L[i].y.toFixed(1)} (${r})`); if (r === 'stuck') { await ev((q) => window.__TC3D.api('player').teleport(q.x, q.z, 0, q.y), L[i]); await step(20); } } if (i % 6 === 0) await shot('stairs'); }
  console.log(`     ${up ? 'עלייה' : 'ירידה'} במדרגות: ${await T() - t0} שנ'`);
}
async function enter(id, doorId) {
  const d = await ev(([a, b]) => window.__TC3D.api('city').rooms().door(a, b), [id, doorId]); if (!d) return note('אין דלת: ' + id);
  let s = await st(); if (s.vid) { await tap('use'); await step(90); }
  s = await st(); if (Math.hypot(s.p.x - d.x, s.p.z - d.z) > 40) { await ev((d) => window.__TC3D.api('player').teleport(d.x + d.nx * 12, d.z + d.nz * 12, d.heading), d); await step(20); }
  await walkTo({ x: d.x + d.nx * 1.5, z: d.z + d.nz * 1.5 }, 1); await ev((t) => window.__bot.walk(t, { stop: 0.2, max: 240, walkOnly: true }), { x: d.wx - d.nx * 3, z: d.wz - d.nz * 3 }); await ev(() => window.__bot.off());
  for (let i = 0; i < 60 && (await st()).state !== 'in'; i++) { await page.waitForTimeout(150); await step(6); }
  if ((await st()).state !== 'in') { await note('ההליכה בדלת לא הכניסה: ' + id); await ev(([a, b]) => window.__TC3D.api('city').rooms().enter(a, { door: b, force: true }), [id, d.id]); for (let i = 0; i < 60 && (await st()).state !== 'in'; i++) { await page.waitForTimeout(150); await step(6); } }
  await step(40); await shot('in');
}
async function lift(storey) {
  const l = await ev(() => { const RM = window.__TC3D.api('city').rooms(), p = RM.pos(); return RM.actions().filter((a) => a.storey === p.storey && /מעלית|lift/.test(a.id + ' ' + (typeof a.text === 'string' ? a.text : ''))).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null; });
  if (!l) return false;
  for (let i = 0; i < 6; i++) { const r = await ev(([t, o]) => window.__bot.room(t, o), [l, { stop: 0.6 }]); if (r.why !== 'chunk') break; }
  for (let k = 1; k <= 8; k++) { await tap('action'); await page.waitForTimeout(150); if (k === 1) await shot('lift'); await page.keyboard.press(String(k)); for (let i = 0; i < 24; i++) { await page.waitForTimeout(80); await step(10); } const p = (await st()).rm; if (p && p.pos.storey === storey) return true; await page.keyboard.press('Escape'); }
  return false;
}
async function leave() {
  const e = await ev(() => { const RM = window.__TC3D.api('city').rooms(), p = RM.pos(); return RM.exits().filter((e) => e.storey === p.storey).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null; });
  if (!e) { if (await lift(0)) return; await note('אין יציאה בקומה'); await ev(() => window.__TC3D.api('city').rooms().exit()); await step(60); return; }
  const o = e.out || [0, 1], ox = Array.isArray(o) ? o[0] : o.x, oz = Array.isArray(o) ? o[1] : o.z;
  await ev(([t, x]) => { window.__bot.room(t, { stop: 0.5 }); window.__bot.room(x, { stop: 0.3, max: 300 }); }, [{ x: e.x - ox * 1.2, z: e.z - oz * 1.2 }, { x: e.x + ox * 1.5, z: e.z + oz * 1.5 }]); for (let i = 0; i < 20 && (await st()).rm; i++) { await page.waitForTimeout(100); await step(8); }
  if ((await st()).rm) { await note('לא יצא בהליכה'); await ev(() => window.__TC3D.api('city').rooms().exit()); await step(60); }
}
// ---- התחלה: 25 מ' מהדמות, והולכים אליה ----
await ev(({ sid, after, dir, far }) => { window.__SID = sid; const G = window.__TC3D, M = G.api('missions'); G.step(20); if (M.active()) M.abort(); if (G.api('player').vehicle()) G.api('player').exit(); M._doneForTest(after); G.step(60); const q = M._sideSpot(sid); const a = q.h + dir * Math.PI / 180; G.api('player').teleport(q.x + Math.sin(a) * far, q.z - Math.cos(a) * far, a + Math.PI); G.step(200); }, { sid: 'ss_' + ID, after: story.start.after || [], dir: +arg('dir', '0'), far: +arg('far', '22') }); await shot('approach');
const q0 = await ev(() => window.__TC3D.api('missions')._sideSpot(window.__SID)); tick0 = await ev(() => window.__TC3D.state().tick); await shot('hook');
for (let i = 0; i < 6 && !(await st()).a; i++) await walkTo(q0, 1.6, 600);
if (!(await st()).a) { await note('הסיפור לא התחיל בהליכה'); await ev(() => window.__TC3D.api('missions').start(window.__SID, { force: true })); }
let last = '', ci = 0, lastShot = -9, same = 0, k0 = '', guard = 0, talk = 0, quiet = 0, tPrev = await T();
while (guard++ < 1600) {
  const s = await st(), t = await T(); if (!s.a || s.a.id !== 'ss_' + ID) break;
  const key = s.a.stepId + '|' + s.a.objective, q = s.q; if (key !== last) { last = key; console.log(`   ${t} שנ' · ${s.a.stepId.split('.')[1]} · ${s.a.objective}`); rows.push([t, s.a.stepId, s.a.objective]); }
  (s.sp || (q && q.speaking) ? (talk += t - tPrev) : (quiet += t - tPrev)); tPrev = t;
  if (key + JSON.stringify(s.p) + ci === k0) same++; else { same = 0; k0 = key + JSON.stringify(s.p) + ci; }
  if (same > 45) { await note('תקוע: ' + s.a.objective + ' ' + JSON.stringify(q || {}).slice(0, 200)); await ev(() => { const M = window.__TC3D.api('missions'); M.trigger('skip'); M.trigger('interact'); }); await step(60); if (same > 60) break; }
  const want = PATH[ci];
  if ((s.a.type === 'choice' || (q && q.ask)) && !s.a.intro && want) { await step(40); await shot('choice'); if (await ev((w) => window.__TC3D.api('missions').trigger('choose', w), want)) { ci++; console.log('     » ' + want); await step(30); continue; } }
  if (await ev(() => /שוב!/.test(document.body.innerText))) { await step(20); await tap('action'); if (t - lastShot >= 4) { lastShot = t; await shot('tap'); } continue; } // לחיצות חוזרות על F
  if (s.a.intro || s.a.scene || s.a.locked || s.sp || (q && (q.speaking || q.busy))) { await step(45); if (t - lastShot >= 4) { lastShot = t; await shot(s.a.stepId.split('.')[1]); } continue; }
  if (q && q.goto) {
    const g = q.goto, up = g.y > FY + 6, isUp = s.p.y > FY + 6; if (up !== isUp && ID === 'clock') { await climb(up); continue; }
    if (Math.hypot(g.x - s.p.x, g.z - s.p.z) > 0.9) { const r = await walkTo(g, 0.7, 1200); if (r === 'stuck') { await note('לא מגיע אל: ' + s.a.objective); await ev((g) => window.__TC3D.api('player').teleport(g.x, g.z, 0, g.y), g); } }
    if (want && q.picks.some((x) => x && x.endsWith('=' + want)) && await ev((w) => window.__TC3D.api('missions').trigger('choose', w), want)) { ci++; console.log('     » ' + want); }
    await ev(() => { const I = window.__TC3D.input; I.hold('action'); window.__TC3D.step(40); I.release('action'); window.__TC3D.step(10); }); if (t - lastShot >= 4) { lastShot = t; await shot(s.a.stepId.split('.')[1]); } continue;
  }
  if (q) {
    if (!q.in) { if (s.rm) { await leave(); continue; } await enter(q.room, q.door); continue; }
    if (q.over) { await leave(); continue; }
    const pi = Math.max(0, q.picks.findIndex((x) => x && want && x.endsWith('=' + want))), id = q.ids[pi], act = id && await ev((id) => { const a = window.__TC3D.api('city').rooms().actions().find((x) => x.id === id); return a ? { id: a.id, x: a.x, z: a.z, storey: a.storey } : null; }, id);
    if (!act) { await step(30); continue; }
    if (act.storey !== s.rm.pos.storey) { if (!await lift(act.storey)) { await note('המעלית לא הביאה לקומה ' + act.storey); await ev((a) => window.__TC3D.api('city').rooms().walkTo(a.x, a.z + 1, 0, a.storey), act); await step(10); } continue; }
    let r = null; for (let i = 0; i < 6; i++) { r = await ev(([t, o]) => window.__bot.room(t, o), [act, { id: act.id, stop: 0.6 }]); if (r.why !== 'chunk') break; }
    if (r.why === 'stuck') { await note('בחדר, לא מגיע אל: ' + s.a.objective); await ev((a) => window.__TC3D.api('city').rooms().walkTo(a.x, a.z, 0, a.storey), act); }
    if (q.picks[pi] && want && q.picks[pi].endsWith('=' + want)) { ci++; console.log('     » ' + want); }
    const near = (await st()).rm; if (near && near.near !== act.id) notes.push(`ליד "${s.a.objective}" ההצעה היא ${near.near}`);
    await ev(() => { const I = window.__TC3D.input; I.hold('action'); window.__TC3D.step(40); I.release('action'); window.__TC3D.step(10); }); await shot(s.a.stepId.split('.')[1]); lastShot = t; continue;
  }
  if (s.rm) { await leave(); continue; }
  if (s.a.need === 'foot') { await tap('use'); await step(90); continue; }
  if (s.a.need === 'vehicle' || s.a.need === 'role') { const v = await ev((id) => { const v = window.__TC3D.api('vehicles').get(id); return v && { x: v.x, z: v.z }; }, s.a.needVid); if (v) { const r = await walkTo(v, 2, 1200); await tap('use'); await step(120); if (!(await st()).vid) { await ev((id) => window.__TC3D.api('player').enter(id), s.a.needVid); await step(90); } } else await step(30); continue; }
  const tg = s.a.target; if (tg) {
    if (s.vid) { await ev((t) => { const G = window.__TC3D, V = G.api('vehicles'), id = G.api('player').vehicle(); V.teleport(id, { x: t.x, z: t.z, heading: V.get(id).heading }); G.step(90); }, tg); continue; }
    if (Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 60) { await ev((t) => { window.__TC3D.api('player').teleport(t.x + 8, t.z + 8, 0); window.__TC3D.step(20); }, tg); }
    if (Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 1) { const r = await walkTo(tg, 0.8, 900); if (r === 'stuck') { await note('לא מגיע אל: ' + s.a.objective); await ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, 0), tg); } }
  }
  await ev(() => { const I = window.__TC3D.input; I.hold('action'); window.__TC3D.step(40); I.release('action'); window.__TC3D.step(10); }); if (t - lastShot >= 4) { lastShot = t; await shot(s.a.stepId.split('.')[1]); }
}
await shot('end');
console.log(`== ${ID} [${PATH}] ${(await st()).done ? '✓ עד הסוף' : '✗ לא נגמר'} · ${await T()} שנ' · דיבור ${talk} · ${notes.length} הערות`); for (const x of notes) console.log('   ! ' + x); console.log('שגיאות: ' + (errs.slice(0, 4).join(' | ') || 'אין'));
await browser.close(); process.exit(0);

// m12.s5b — הדיג עם קפטן נחום, במקשים בלבד. חמישה שחקנים:
//   חדש; כבר דג ואין לו רישיון; לא נוגע במקשים; מאבד כל דג; יוצא באמצע (E) וממשיך עם G. כולם חייבים להמשיך לרמז ולשלב הבא,
//   והשחקן החדש תופס תוך 90 שניות מהרגע שלקח את החכה. בלי שגיאות, ובסוף השליטה חוזרת.
// שימוש: node tests/missions/fish_story.mjs --dist=<בנייה> [--shots=<תיקייה>]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SHOTS = opt('shots', null); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const WHO = [['new', 'שחקן חדש'], ['old', 'כבר דג, בלי רישיון'], ['idle', 'לא נוגע במקשים'], ['loser', 'מאבד כל דג'], ['quit', 'יוצא באמצע וממשיך עם G']];
const only = (opt('only', '') || '').split(',').filter(Boolean);
for (const [who, name] of WHO) {
  if (only.length && !only.includes(who)) continue;
  const p = await b.newPage({ viewport: { width: SHOTS ? 960 : 320, height: SHOTS ? 540 : 180 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=9');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const start = await p.evaluate(async (who) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), F = T.api('fishing');
    const story = await (await fetch('./data/story/missions_ch3.json')).json(), k = story.missions.find((m) => m.id === 'm12').steps.findIndex((q) => q.id === 'm12.s5b');
    if (who === 'old') for (let i = 0; i < 8; i++) F.land(F.engine().catchFish({ rod: 'rod-l1', bait: 'bait-bread', water: 'shore', zone: 'pier', easy: true }, Math.random), { water: 'shore' });
    if (P.vehicle()) P.exit(true); P.teleport(975, 1192, -Math.PI / 2); T.step(30);
    M.start('m12', { force: true, from: k }); T.step(30);
    window.__f = { lines: [], phases: [], keys: {}, seq: 0 };
    const set = (n, v) => { if (!!window.__f.keys[n] !== v) { window.__f.keys[n] = v; v ? T.input.hold(n) : T.input.release(n); } };
    window.__f.set = set;
    window.__f.note = () => { for (const e of T.events(60)) { if (e.seq <= window.__f.seq) continue; window.__f.seq = e.seq; if (/^fishing:/.test(e.type)) window.__f.phases.push(e.type.slice(8)); if (/say|dialog|line|subtitle|voice-start/.test(e.type) && e.payload && (e.payload.lineId || e.payload.id)) window.__f.lines.push(e.payload.lineId || e.payload.id); } };
    return { k, a: M.active() && M.active().objective, trial: F.trialLeft() };
  }, who);
  // הליכה עם נחום, במקשים ביחס למצלמה
  const r = await p.evaluate(async (who) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), F = T.api('fishing'), f = window.__f, set = f.set, rest = () => new Promise((q) => setTimeout(q, 15));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = { who, log: [] }, cam = T.api('render').camera();
    let t = 0, took = null, caught = null, quit = 0, last = '', shotAt = [];
    const total0 = F.log().total;
    while (t < 60 * 260) {
      const a = M.active(); f.note();
      if (!a || a.stepId !== 'm12.s5b') { out.next = a && a.stepId; break; }
      const key = a.phase + '/' + F.state().phase; if (key !== last) { last = key; out.log.push(Math.round(t / 60) + 'ש ' + key + ' ' + a.objective); }
      if (a.phase === 'walk' && a.target) {
        const q = P.position(), e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), rel = wrap(Math.atan2(a.target.x - q.x, -(a.target.z - q.z)) - yaw);
        set('up', Math.cos(rel) > 0.38); set('down', Math.cos(rel) < -0.38); set('right', Math.sin(rel) > 0.38); set('left', Math.sin(rel) < -0.38);
      } else for (const k of ['up', 'down', 'left', 'right']) set(k, false);
      if (a.phase === 'ready') { if (who === 'quit' && quit) T.input.tap('mission'); else { T.input.tap('action'); if (took == null) took = t; } T.step(20); t += 20; await rest(); await rest(); continue; }
      const ph = F.state().phase;
      if (caught == null && F.log().total > total0) caught = t;
      if (who !== 'idle' && a.phase === 'fish') {
        if (who === 'quit' && ph === 'wait' && !quit) { quit = 1; set('action', false); T.input.tap('use'); T.step(10); t += 10; continue; }
        if (ph === 'aim') { set('action', true); T.step(45); set('action', false); T.step(10); t += 55; continue; }
        if (ph === 'bite') { if (who === 'loser') { set('action', false); } else { T.input.tap('action'); } }
        if (ph === 'fight') set('action', Math.floor(t / 60) % 4 !== 3); else set('action', false);
      } else set('action', false);
      if (a.phase === 'caught' && ph === 'show' && !shotAt.includes('show')) { shotAt.push('show'); T.step(40); t += 40; f.shot = true; await rest(); }
      T.step(5); t += 5; if (t % 60 === 0) await rest();
    }
    for (const k of Object.keys(f.keys)) set(k, false);
    T.step(30); f.note();
    return { ...out, sec: Math.round(t / 60), took: took == null ? null : Math.round(took / 60), catchSec: caught == null || took == null ? null : Math.round((caught - took) / 60), got: F.log().total - total0, creel: F.creel().length, fish: F.state().phase, ctl: P.controlEnabled(), ev: f.phases, lines: [...new Set(f.lines)] };
  }, who);
  const want = who === 'quit' ? 0 : 1;
  ok(`${name}: ממשיכים לשלב הבא`, r.next === 'm12.s6', `${r.sec} שנ' · ${start.a}`);
  ok(`${name}: ${want ? 'נתפס דג אחד' : 'בלי דג, ובלי להיתקע'}`, want ? r.got === 1 : r.got === 0, `דג אחרי ${r.catchSec} שנ' · ${r.ev.join(' ')}`);
  if (who === 'new' || who === 'old') ok(`${name}: תוך 90 שניות`, r.catchSec != null && r.catchSec <= 90, r.catchSec + " שנ'");
  ok(`${name}: הדיג נסגר והשליטה חזרה`, r.fish === 'idle', JSON.stringify({ fish: r.fish, ctl: r.ctl }));
  ok(`${name}: בלי שגיאות`, !errs.length, errs.slice(0, 2).join(' | ').slice(0, 200));
  console.log('    ' + r.log.join('\n    ')); console.log('    שורות: ' + r.lines.join(' '));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${who}.jpg`, type: 'jpeg', quality: 80 });
  await p.close();
}
await b.close();
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
process.exit(bad ? 1 : 0);

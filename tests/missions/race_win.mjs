// מירוץ החובה של m20, במקשים ובלי ניטרו: מי שמכוון אל הסימון ונוסע נקי חייב לנצח לכל המאוחר בניסיון השלישי.
// שלושה נהגים: רגיל; מחשב חלש (15 פריימים בשנייה — מקש מתחלף רק כל 4 צעדים, ומגיבים באיחור); ונהג לא מדויק שמתקן רק בסטייה גדולה.
// נבדק גם שהיריב לא נראה עומד: המהירות שלו באמצע המירוץ לא יורדת מתחת ל-7 מ'/שנ' (25 קמ"ש).
// שימוש: node tests/missions/race_win.mjs --dist=<בנייה>
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const DRIVERS = [
  { name: 'נהג רגיל', every: 2, lag: 10, dead: 0.06 },
  { name: 'מחשב חלש, 15 פריימים בשנייה', every: 4, lag: 20, dead: 0.08 },
  { name: 'נהג לא מדויק', every: 4, lag: 28, dead: 0.2 },
];
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const d of DRIVERS) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(s.url + '?test=missions');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const r = await p.evaluate(async (d) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), I = T.input;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const rest = () => new Promise((f) => setTimeout(f, 0));
    const keys = {}, set = (k, v) => { if (!!keys[k] !== v) { keys[k] = v; if (v) I.hold(k); else I.release(k); } };
    const until = (f, max) => { for (let i = 0; i < max; i += 5) { if (f()) return true; T.step(5); } return !!f(); };
    const story = await (await fetch('./data/story/missions_ch4.json')).json();
    const all = []; (function walk(o) { if (o && typeof o === 'object') { if (o.id === 'm20' && Array.isArray(o.steps)) all.push(o); Object.values(o).forEach(walk); } })(story);
    const from = all[0].steps.findIndex((q) => q.type === 'race');
    M.start('m20', { force: true, from }); T.step(60);
    const out = [];
    for (let go = 1; go <= 3; go++) {
      if (go > 1) { I.tap('mission'); T.step(120); }
      let a = M.active();
      if (!a) { out.push({ go, err: 'לא חזר לנסות שוב' }); break; }
      // שיחת הפתיחה → עולים לסירה → קו הזינוק
      for (let i = 0; i < 80 && a && !/^(count|run)$/.test(a.phase || ''); i++) {
        if (a.need) {
          const vid = a.needVid || (a.target && V.nearest(a.target.x, a.target.z, 12, (v) => v.driver !== 'ai')), v = vid && V.get(vid);
          if (v) { if (P.vehicle()) P.exit(true); P.teleport(v.x, v.z, v.heading); T.step(1); P.enter(vid, true); }
        } else if (!a.intro && a.phase === 'gather' && a.target && P.vehicle()) V.teleport(P.vehicle(), { x: a.target.x, z: a.target.z, heading: 0 });
        T.step(30); a = M.active();
      }
      if (!until(() => (M.active() || {}).phase === 'run', 60 * 40)) { out.push({ go, err: 'לא התחיל: ' + JSON.stringify([(M.active() || {}).phase, (M.active() || {}).need, (M.active() || {}).intro, P.vehicle(), M.active()]).slice(0, 700) }); break; }
      const me = P.vehicle(), v0 = V.get(me), rid = V.nearest(v0.x, v0.z, 40, (v) => v.id !== me && v.driver === 'ai');
      const seen = [], q = { go, rid: !!rid, minKmh: 999, gap: [] }, step0 = M.active().stepId;
      let t = 0, res = null, lead = 0, slow = 0;
      while (t < 60 * 240 && !res) {
        a = M.active();
        if (!a) res = 'הפסד'; else if (a.stepId !== step0) res = 'ניצחון'; else {
          const v = V.get(me), g = a.target;
          if (g) seen.push(wrap(Math.atan2(g.x - v.x, -(g.z - v.z)) - v.heading));
          const e = seen[Math.max(0, seen.length - 1 - Math.round(d.lag / d.every))] || 0; // מה שהנהג ראה לפני רגע
          set('up', true); set('left', e < -d.dead); set('right', e > d.dead);
          const rv = rid && V.get(rid);
          if (rv && t > 60 * 8 && t % 30 < d.every) { const k = Math.abs(rv.speed || 0); if (k < 7) slow++; q.minKmh = Math.min(q.minKmh, Math.round(k * 3.6)); if (g) lead = Math.round(Math.hypot(g.x - v.x, g.z - v.z) - Math.hypot(g.x - rv.x, g.z - rv.z)); if (t % 600 < d.every) q.gap.push(lead); }
          T.step(d.every); t += d.every;
          if (t % 1200 < d.every) await rest();
        }
      }
      for (const k in keys) set(k, false);
      out.push({ ...q, res: res || 'לא נגמר', sec: Math.round(t / 60), slowSec: slow / 2 });
      if (res === 'ניצחון') break;
      T.step(90);
    }
    return out;
  }, d);
  const win = r.find((x) => x.res === 'ניצחון'), calm = r.every((x) => !(x.slowSec > 2));
  const ok = !!win && calm && r.every((x) => x.rid) && !errs.length;
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${d.name}: ${win ? 'ניצח בניסיון ' + win.go : 'לא ניצח ב-3 ניסיונות'}${calm ? '' : ' · היריב נראה עומד'}`);
  for (const x of r) console.log('    ' + JSON.stringify(x));
  if (errs.length) console.log('    שגיאות: ' + errs.join(' | ').slice(0, 300));
  await p.close();
}
await b.close();
console.log(bad ? `${bad} נכשלו` : '3/3 עברו');
process.exit(bad ? 1 : 0);

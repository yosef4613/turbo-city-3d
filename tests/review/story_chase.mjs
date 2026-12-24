// המרדף של m13 במקשים בלבד, בלי השלמה של הבודק: הנהג נוסע אחרי העקבות של הרכב האפור (מה ששחקן רואה), מגיב באיחור, ונסוג כשנתקע בקיר.
// נכשל? לוחץ "נסה שוב" (G) עד 4 ניסיונות. --lose: בניסיון הראשון השחקן נזרק רחוק ומפסיד, כדי לבדוק את "נסה שוב".
// שימוש: node tests/review/story_chase.mjs --dist=<בנייה> --out=<תיקייה> [--lose]
import { chromium } from 'playwright';
import fs from 'node:fs';
import { serve } from '../../tools/serve.mjs';
import { chasePage } from './story_chase_page.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const OUT = opt('out'), LOSE = process.argv.includes('--lose'); fs.mkdirSync(OUT, { recursive: true });
const s = await serve(opt('dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const DRIVERS = [{ name: 'נהג רגיל', every: 3, lag: 9, dead: 0.07, top: 17 }, { name: 'נהג איטי ולא מדויק', every: 5, lag: 20, dead: 0.13, top: 12 }].slice(0, +opt('n', 2));
let bad = 0;
for (const d of DRIVERS) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await p.goto(s.url + '?test=missions&keys&rstill');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  await p.evaluate(chasePage, { ...d, start: true });
  let r, tries = 1; const log = [];
  for (let i = 0; i < 160; i++) {
    r = await p.evaluate(([n, l]) => window.__chase(n, l), [600, LOSE && tries === 1]);
    if (i % 2 === 0) { await p.setViewportSize({ width: 960, height: 540 }); await p.evaluate(async () => { for (let i = 0; i < 3; i++) { window.__TC3D.step(1); await new Promise((q) => setTimeout(q, 60)); } }); await p.screenshot({ path: `${OUT}/${DRIVERS.indexOf(d)}_${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 72 }); await p.setViewportSize({ width: 320, height: 180 }); }
    if (r.win) break;
    if (r.fail) { log.push(`ניסיון ${tries} נכשל אחרי ${Math.round(r.t / 60)} שנ', מרחקים ${r.gaps.join(',')}`); if (tries++ >= 4) break; await p.evaluate(() => window.__retry()); }
  }
  if (!r.win) bad++;
  console.log(`${r.win ? '✓' : '✗'} ${d.name}: ${r.win ? `תפס אותו בניסיון ${tries}, ${Math.round(r.t / 60)} שנ'` : 'לא תפס'} · מרחק כל 10 שנ': ${(r.gaps || [r.gap]).join(',')} · נסיגות ${r.backs}`); for (const l of log) console.log('    ' + l); console.log('    ' + JSON.stringify(r.ev)); if (errs.length) console.log('    שגיאות: ' + errs.slice(0, 3).join(' | '));
  await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);

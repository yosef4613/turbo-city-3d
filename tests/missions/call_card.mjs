// כרטיס השיחה מראה את מי שמדבר עכשיו: גדעון, ומיד אחריו ריבי על אותו קו — בטלפון (עמידה) ובדיבורית.
// שימוש: node tests/missions/call_card.mjs --dist=<בנייה> [--shots=<תיקייה>]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SHOTS = opt('shots', null); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const say = (who, text, id) => p.evaluate(([w, t, i]) => { window.__TC3D.api('ui').phoneMessage(w, t, { app: 'call', lineId: i, ms: 6000 }); }, [who, text, id]);
  const card = () => p.evaluate(() => { const e = document.querySelector('.call'); return e ? { nm: e.querySelector('.nm').textContent, rl: e.querySelector('.rl').textContent, cc: e.style.getPropertyValue('--cc'), av: e.querySelector('.av').innerHTML.length } : null; });
  await say('gideon', 'אני תמיד צעד אחד לפני.', 't.1'); await p.waitForTimeout(1600); const a = await card();
  if (SHOTS) await p.screenshot({ path: SHOTS + '/card_1.png' });
  await say('yosef', 'שלום גדעון.', 't.2'); await p.waitForTimeout(300); const y = await card();
  await say('rivi', 'נו? מה הוא רצה?', 't.3'); await p.waitForTimeout(400); const r = await card();
  if (SHOTS) await p.screenshot({ path: SHOTS + '/card_2.png' });
  ok('טלפון: גדעון על הכרטיס', a && a.nm.includes('גדעון'), JSON.stringify(a));
  ok('טלפון: יוסף עונה — הכרטיס נשאר על גדעון', y && a && y.nm === a.nm, JSON.stringify(y));
  ok('טלפון: ריבי מדברת — הכרטיס עובר לריבי', r && a && r.nm.includes('ריבי') && r.cc !== a.cc && r.rl !== a.rl, JSON.stringify(r));
  ok('הכרטיס לא מגלה את ההמשך', a && r && !/סוד|מגדלור|מסמכים/.test(a.rl + r.rl), a && r ? a.rl + ' · ' + r.rl : '');
  ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
} finally { await b.close(); s.close && s.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

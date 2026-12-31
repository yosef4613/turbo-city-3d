#!/usr/bin/env node
// הכלל של הבעלים: למקום שיש לו פנים נכנסים בהליכה מהדלת — בלי הנחיית F ברחוב. הבדיקה עומדת ליד הדלת של כל 50 הנכסים, ברגל וברכב:
// יש פנים (חנות של city/inside, קניון, טרמינל, או מבנה של city/rooms) — אין F; אין פנים — יש F, כדי שאפשר יהיה לקנות.
// ולכל אחד: מהדלת אפשר לקנות (canBuyHere), כלומר גם מבפנים. TC3D_DIST — תיקיית הבנייה.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, cond, info = '') => { if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&tod=12');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), C = T.api('city'), out = [];
    T.settings.set('quality', 'low'); T.step(5);
    E.add(500000, 'test'); T.emit('story:chapter', { chapter: 6 });
    const shops = new Set(C.inside().doors().map((d) => d.biz).filter(Boolean)), rooms = new Set((C.rooms().places() || []).map((p) => p.id));
    C.inside().testLock(true); // עומדים ליד הדלת בלי להיכנס
    const visit = (how) => { for (const b of E.businesses()) {
      const d = E.asset(b.id).door;
      P.teleport(d[0] + d[2] * 2.4, d[1] + d[3] * 2.4, Math.atan2(d[2], -d[3])); T.step(24);
      const f = T.state().ui.place, a = E.asset(b.id).walkin;
      out.push({ how, id: b.id, mode: P.mode(), room: shops.has(b.id) || a === 'mall' || a === 'terminal' || a === 'farm' || rooms.has(a), f: f && /^biz:/.test(f) ? f : null, buy: E.canBuyHere(b.id) });
    } };
    visit('drive'); P.exit(); T.step(120); visit('foot');
    return out;
  });
  for (const how of ['foot', 'drive']) {
    const L = r.filter((q) => q.how === how), he = how === 'foot' ? 'ברגל' : 'ברכב';
    ok(`${he}: עברנו על כל הנכסים`, L.length === 137 && L.every((q) => q.mode === how), String(L.length));
    const F = L.filter((q) => q.room && q.f), N = L.filter((q) => !q.room && !q.f), B = L.filter((q) => !q.buy);
    ok(`${he}: אין F ברחוב ליד מקום שיש לו פנים`, !F.length, `${L.filter((q) => q.room).length} עם פנים${F.length ? ' · ' + F.map((q) => q.id + '→' + q.f).join(', ') : ''}`);
    ok(`${he}: יש F ליד מקום בלי פנים`, !N.length, `${L.filter((q) => !q.room).map((q) => q.id).join(', ')}${N.length ? ' · חסר: ' + N.map((q) => q.id).join(', ') : ''}`);
    ok(`${he}: מהדלת אפשר לקנות`, !B.length, B.map((q) => q.id).join(', '));
  }
  ok('אין שגיאות', !errors.length, errors.slice(0, 2).join(' | '));
} finally { await browser.close(); server.close(); }
console.log(bad ? `\n${bad} נכשלו` : '\nהכול עבר');
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
// (r9-realcars) הרכבים בחצרות של מוסך טורבו (city/street/yard_cars.js): בכל שלב הם עומדים, אפשר להיכנס לכלי של הצי ולנסוע בו, המקום
// נשאר ריק, מעבר שלב לא מכפיל ולא משאיר רכבים, הצי יוצא מהשער, משימה מפנה את הצי, ושמירה וטעינה לא יוצרות כלי שני.
//   node tests/garage/yard_cars.mjs   (TC3D_DIST — תיקיית בנייה קיימת)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } }), errors = [];
  page.setDefaultTimeout(240000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + '?test&nosave&nomenu&tod=12&q=low');
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    window.Y = {
      T: window.__TC3D,
      slots: () => window.__TC3D.api('city').parkedSlots().filter((s) => s.yard === 'growth'),
      stage: async (n) => { window.__TC3D.api('growth').setStage(n); for (let i = 0; i < 6; i++) { window.__TC3D.step(10); await new Promise((r) => setTimeout(r, 60)); } return window.__TC3D.api('growth').site(); },
      foot: () => { const P = window.__TC3D.api('player'); if (P.vehicle()) { P.exit(); window.__TC3D.step(90); } },
    };
  });
  const st = await ev(async () => { const o = {}; for (const n of [1, 2, 3, 4, 5, 4, 5]) { const i = await Y.stage(n); const S = Y.slots(); (o[n] = o[n] || []).push([i.drive || 0, S.length, S.filter((s) => s.on).length]); } return o; });
  ok('בכל שלב: כל הרכבים שאפשר לנהוג בהם עומדים, ואין כפולים אחרי מעבר הלוך ושוב', Object.values(st).every((L) => L.every(([d, n, on]) => d === n && on === n)) && st[2][0][0] >= 1 && st[3][0][0] >= 5 && st[5][0][0] >= 25, JSON.stringify(st));

  const dep = await ev(async () => {
    const { T } = Y, L = T.api('growth').lot(), seen = []; T.api('player').teleport(L.x - 45, L.z - 10, 0);
    for (let i = 0; i < 160 && !seen.includes('gone'); i++) { T.step(30); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 10)); const d = T.api('growth').site().departs.find((e) => e.site === 'compound'); if (d && !seen.includes(d.state)) seen.push(d.state); }
    return seen;
  });
  ok('כלי צי יוצא מהשער ומצטרף לתנועה', dep.includes('driving') && dep.includes('gone'), dep.join(' → '));

  const drive = await ev(async (type) => {
    const { T } = Y, P = T.api('player'), V = T.api('vehicles'); Y.foot();
    const s = Y.slots().find((q) => q.type === type && q.on), rx = Math.cos(s.h), rz = Math.sin(s.h);
    P.teleport(s.x - rx * (s.W + 0.9), s.z - rz * (s.W + 0.9), s.h);
    for (let i = 0; i < 20 && !s.vid; i++) { T.step(6); await new Promise((r) => setTimeout(r, 60)); }
    const vid = s.vid; if (!vid) return { err: 'לא הפך לרכב אמיתי' };
    P.enter(vid); T.step(260);
    const inside = P.vehicle() === vid, y0 = V.get(vid), H = T.api('city').groundAt ? T.api('city').groundAt(s.x, s.z) : null;
    T.input.hold('up'); T.step(150); T.input.release('up'); T.step(40);
    const g = V.get(vid);
    window.__s = s; window.__vid = vid;
    return { inside, type: g.type, moved: Math.hypot(g.x - s.x, g.z - s.z), empty: !s.on, dmg: g.damage, y: y0.y, H };
  }, 'turbo_truck');
  ok('נכנסים למשאית טורבו מהחצר ונוסעים, והמקום שלה ריק', drive.inside && drive.type === 'turbo_truck' && drive.moved > 3 && drive.empty, JSON.stringify(drive));

  const again = await ev(async () => { const { T } = Y; await Y.stage(5); T.step(120); return { empty: !window.__s.on, there: !!T.api('vehicles').get(window.__vid), same: Y.slots().includes(window.__s) }; });
  ok('בנייה מחדש של אותו שלב לא מחזירה משאית שנייה', again.empty && again.there && again.same, JSON.stringify(again));

  const guest = await ev(async () => {
    const { T } = Y, P = T.api('player'); Y.foot();
    const s = Y.slots().find((q) => q.type === 'minivan' && q.on); P.teleport(s.x - Math.cos(s.h) * 1.9, s.z - Math.sin(s.h) * 1.9, s.h);
    for (let i = 0; i < 20 && !s.vid; i++) { T.step(6); await new Promise((r) => setTimeout(r, 60)); }
    const live = !!s.vid; P.teleport(s.x + 60, s.z + 30, 0); T.step(120); return { live, back: !s.vid && s.on };
  });
  ok('רכב של לקוח: אמיתי כשעומדים לידו, וחוזר לתצוגה כשמתרחקים', guest.live && guest.back, JSON.stringify(guest));

  const hold = await ev(() => { const { T } = Y, own = () => Y.slots().filter((s) => s.type.startsWith('turbo_') && s.on).length, a = own(); T.api('growth').holdFleet(true); T.step(20); const b = own(), g = Y.slots().filter((s) => !s.type.startsWith('turbo_') && s.on).length; T.api('growth').holdFleet(false); T.step(20); return { a, b, c: own(), g }; });
  ok('משימה מפנה את הצי (הלקוחות נשארים), והוא חוזר', hold.a > 10 && hold.b === 0 && hold.c === hold.a && hold.g > 5, JSON.stringify(hold));

  const sv = await ev(async () => {
    const { T } = Y, V = T.api('vehicles'), S = window.__s, saved = T.save('yard');
    Y.foot(); T.load('yard'); for (let i = 0; i < 8; i++) { T.step(20); await new Promise((r) => setTimeout(r, 60)); }
    const s = Y.slots().find((q) => Math.hypot(q.x - S.x, q.z - S.z) < 0.3 && q.type === S.type);
    return { saved, slot: !!s, empty: s && !s.on, trucks: V.list().filter((v) => v.type === 'turbo_truck' && v.driver !== 'ai').length };
  });
  ok('שמירה וטעינה: המשאית שלקחנו קיימת פעם אחת, והמקום שלה ריק', sv.slot && sv.empty && sv.trucks === 1, JSON.stringify(sv));
  const down = await ev(async () => { await Y.stage(1); return Y.slots().length; });
  ok('חזרה לשלב 1: אין רכבי חצר', down === 0, String(down));
  ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); } finally { await browser.close(); await server.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

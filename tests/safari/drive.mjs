#!/usr/bin/env node
// הספארי — סיבוב שלם ברכב, במקשי נהיגה אמיתיים: כרטיס בקופה, מחסום, המדריך ברדיו, שער כפול של האריות, אי אפשר לצאת אצלם, ויציאה. (צילום מתוך הרכב — play.mjs)
import { ok, start } from './lib.mjs';
const T = await start(), { E } = T;
const pilot = (stopAt, max = 9000) => E(({ stopAt, max }) => { // נוסע לפי נקודות המסלול; עוצר כשמגיעים ל-stopAt (אחוז מהמסלול) או כשנתקעים
  const S = __S, { T } = S, Q = window.__LOOP, n = Q.length, I = T.input, G = []; let stuck = 0, lastU = 0, lastV = 0, i = window.__at ?? 0, hits = 0, maxOff = 0;
  for (let k = 0; k < max; k++) {
    const p = S.A('player').position(), u = p.x - 3880, v = p.z - 2600; let b = i, bd = 1e9; for (let j = -3; j < 12; j++) { const q = Q[(i + j + n) % n], d = Math.hypot(q[0] - u, q[1] - v); if (d < bd) { bd = d; b = (i + j + n) % n; } } i = b; maxOff = Math.max(maxOff, bd); const t = Q[(i + 3) % n], want = Math.atan2(t[0] - u, -(t[1] - v)); let w = want - p.heading; w -= Math.round(w / 6.28318) * 6.28318; const sp = Math.abs(p.speed) * 3.6;
    const wall = S.sf().near(p.x + Math.sin(p.heading) * 4, p.z - Math.cos(p.heading) * 4, 2.6).length; if (wall) hits++;
    I.setVirtual('left', w < -0.05); I.setVirtual('right', w > 0.05); I.setVirtual('up', sp < 24); I.setVirtual('down', sp > 31); T.engine.loop.step(2, false);
    if (k % 60 === 0) { const g = S.sf().site(); G.push(['lion-in-0', 'lion-in-1', 'lion-out-0', 'lion-out-1'].map((id) => +g.gate(id).open.toFixed(1)).join('/')); if (Math.hypot(u - lastU, v - lastV) < 0.4) stuck++; else stuck = 0; lastU = u; lastV = v; if (stuck > 9) break; }
    if (i / n >= stopAt && i / n < stopAt + 0.06) break;
  }
  for (const a of ['left', 'right', 'up', 'down']) I.setVirtual(a, false); window.__at = i; for (let k = 0; k < 90; k++) { I.setVirtual('down', Math.abs(S.A('player').position().speed) > 0.4 && S.A('player').position().speed > 0); T.engine.loop.step(1, false); } I.setVirtual('down', false); T.engine.loop.step(5, false);
  return { at: +(i / n).toFixed(3), stuck, hits, maxOff: +maxOff.toFixed(1), pos: S.pos(), gates: [...new Set(G)], guide: S.status().tour };
}, { stopAt, max });
const { LOOP } = await import('../../src/shared/safari.js'); await E((L) => { window.__LOOP = L; }, LOOP);
// רכב על דרך הכניסה, לפני הקופה
const car = await E(() => { const S = __S; S.out(); S.go(-6, 36); const [x, z] = S.W(-3.6, 45), vid = S.A('vehicles').spawn('hatch', { x, z, heading: Math.PI }, { driver: 'none' }); S.A('player').enter(vid, { instant: true }); S.st(150); return S.pos(); });
ok('יושבים ברכב לפני הקופה', car.mode !== 'foot', car);
await E(() => { const S = __S, I = S.T.input; for (let k = 0; k < 400; k++) { const p = S.pos(), s = S.A('player').position().speed; I.setVirtual('up', p.v < 53 && s < 4); I.setVirtual('down', p.v > 54 && s > 0.3); S.st(1); if (p.v > 54 && s < 0.4) break; } I.setVirtual('up', false); I.setVirtual('down', false); S.st(20); });
await E(() => { __S.st(6); __S.draw(1); }); await T.page.waitForTimeout(350); const p0 = await E(() => ({ t: __S.prompt(), pos: __S.pos(), money: __S.A('economy').money() })); ok('ליד הקופה: F לכרטיס', /כרטיס לסיבוב/.test(p0.t), p0);
await T.key('KeyF', 3); const p1 = await E(() => { __S.st(90); return { st: __S.status(), money: __S.A('economy').money(), arm: __S.sf().site().gate('ticket').open }; }); ok('שילמנו 40 ₪ והמחסום עלה', p0.money - p1.money === 40 && p1.arm > 0.95 && p1.st.ticket, { arm: p1.arm, d: p0.money - p1.money });
await E(() => { const S = __S, I = S.T.input; for (let k = 0; k < 700; k++) { const p = S.A('player').position(), v = p.z - 2600; if (v > 92) break; let w = Math.atan2((v < 74 ? -3.4 : 1) - (p.x - 3880), 14) * 0.6; const h = Math.PI - w; let e = h - p.heading; e -= Math.round(e / 6.28318) * 6.28318; I.setVirtual('left', e < -0.04); I.setVirtual('right', e > 0.04); I.setVirtual('up', p.speed < 6); S.st(1); } window.__at = 1; });
const g = await pilot(0.46); ok('נוסעים על המסלול עד לפני האריות, בלי להיתקע', g.stuck < 9 && g.at > 0.44, g); ok('המדריך מדבר ליד כל אזור', g.guide && ['start', 'giraffe', 'gazelle', 'zebra', 'ostrich', 'elephant'].filter((k) => g.guide.includes(k)).length >= 4, g.guide);
const l = await pilot(0.62); ok('נכנסים לאזור האריות', l.stuck < 9 && l.pos.u < -100, l); const both = g.gates.concat(l.gates).filter((s) => { const [a, b] = s.split('/').map(Number); return a > 0.3 && b > 0.3; }); ok('שער כפול: אף פעם לא פתוחים שניהם יחד', !both.length && g.gates.concat(l.gates).some((s) => +s.split('/')[1] > 0.7), g.gates.concat(l.gates).join(' '));
await T.key('KeyE', 60); const x = await E(() => { __S.st(60); return { ...__S.pos(), lions: __S.sf().info().lions }; }); ok('E אצל האריות: נשארים ברכב', x.mode !== 'foot' && x.lions, x);
const o = await pilot(0.9); ok('יוצאים מאזור האריות וממשיכים', o.stuck < 9 && o.at > 0.88, o); const e = await pilot(0.985); ok('סיבוב שלם', e.at > 0.97, { at: e.at, guide: e.guide && e.guide.length }); ok('הסיבוב נרשם', (await E(() => __S.status().tours)) >= 1);
await T.end();

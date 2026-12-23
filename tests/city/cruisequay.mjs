#!/usr/bin/env node
// מסוף הנוסעים (r6-cruise): הולכים לאורך הרציף, נכנסים לאולם ויוצאים, עולים בכבש ובגשרון עד הדופן; נוסעים מהטיילת פנימה ולאורך
// הרציף; המעקה עוצר רכב; האונייה צמודה ולא חודרת; והגשרון עולה לפני שהיא יוצאת. שימוש: [TC3D_DIST=<dist>] node tests/city/cruisequay.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (/מסוף הנוסעים/.test(m.text())) errors.push(m.text()); });
let fails = 0;
const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
await page.goto(`${server.url}?test&tod=11&quality=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
const r = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), C = T.api('city'), I = T.input, out = { foot: {}, car: {} };
  T.step(2); T.api('traffic').setDensity(0);
  if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
  const cr = C.cruise(), Q = cr.quay;
  // גובה ההליכה בכל שטח הרציף, גם מעל המים, ומשטח שנרשם בגובה המצויר
  out.holes = []; for (let x = Q.face + 1.6; x < Q.x1; x += 0.5) for (let z = Q.z0 + 1; z < Q.z1 - 0.5; z += 0.5) { if (x < Q.ramp.x + 1.3 && z > Q.ramp.z0 - 0.4 && z < Q.ramp.zFoot + 0.3) continue; if (Math.abs(W.raycastGround(x, z) - Q.y) > 0.02) out.holes.push([x, z, W.raycastGround(x, z)]); }
  out.lift = [[902, 2150], [908, 2240], [930, 2205], [946, 2205], [928, 2220]].map(([x, z]) => +C.standLift(x, z).toFixed(3));
  out.poi = !!W.poi('cruise_terminal');
  // הליכה לפי נקודות ציון: פונים אל הנקודה והולכים; מודדים כמה הגובה רחוק ממה שמותר
  const walk = (pts, max = 60) => {
    const o = { ok: true, low: 99, high: -99 }; P.teleport(pts[0][0], pts[0][1], 0); T.stepOnly(20);
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i]; let done = false;
      { const p = P.position(); P.teleport(p.x, p.z, Math.atan2(x - p.x, -(z - p.z))); } // רק הכיוון; מכאן הליכה רצופה
      for (let t = 0; t < max; t += 0.1) { const p = P.position(); if (Math.hypot(p.x - x, p.z - z) < 0.45) { done = true; break; } I.hold('up'); T.stepOnly(6); const q = P.position(); o.low = Math.min(o.low, q.y); o.high = Math.max(o.high, q.y); }
      const p = P.position(); o.at = [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)];
      if (!done) { o.ok = false; o.stuck = i; break; }
    }
    I.clear(); T.stepOnly(10); return o;
  };
  out.foot.quay = walk([[906, 2095], [906, 2262], [902.1, 2262], [902.1, 2228]], 150);
  out.foot.hall = walk([[908, 2219.6], [922, 2219.6], [927.4, 2217], [927.4, 2208]]);
  // המעקה: הולכים מערבה אל המים — נעצרים
  P.teleport(903, 2150, -Math.PI / 2); I.hold('up'); T.stepOnly(240); I.clear(); out.stop = P.position().x;
  // הגשרון למטה כשהאונייה עוגנת; עולים בכבש עד הדופן וחוזרים
  for (let i = 0; i < 1500 && !cr.info().down; i++) T.stepOnly(60);
  out.ship = cr.info();
  out.gap = Q.face - (out.ship.x + 12);
  out.foot.board = walk([[Q.ramp.x, 2218.4], [Q.ramp.x, 2210], [Q.ramp.x, cr.flap.z], [cr.flap.x - 1.6, cr.flap.z]]);
  out.top = P.position().y;
  out.foot.back = walk([[P.position().x, P.position().z], [Q.ramp.x, cr.flap.z], [Q.ramp.x, 2210], [Q.ramp.x, 2218.4]]);
  out.people = cr.info();
  return out;
});
const c = await page.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), I = T.input, out = {};
  T.api('city').parkedClear([{ x: 950, z: 2205 }, { x: 958, z: 2205 }], 9);
  P.teleport(962, 2207, 0); T.stepOnly(5);
  const id = V.spawn('sedan', { x: 964, z: 2203.2, heading: -Math.PI / 2 }, {}), vid = id && id.id ? id.id : id;
  P.enter(vid); for (let i = 0; i < 40 && P.vehicle() !== vid; i++) T.stepOnly(30);
  out.in = P.vehicle() === vid;
  const drive = (x0, z0, h, max, vm, done) => {
    V.teleport(vid, { x: x0, z: z0, heading: h }); T.stepOnly(40); const o = { bump: 0, low: 99 };
    for (let t = 0; t < max; t += 0.1) { const g = V.get(vid); if (Math.abs(g.speed) > vm) I.release('up'); else I.hold('up'); T.stepOnly(6); const q = V.get(vid); if (t > 1) { o.bump = Math.max(o.bump, Math.abs(q.y - W.raycastGround(q.x, q.z))); o.low = Math.min(o.low, q.y); } o.at = [+q.x.toFixed(1), +q.y.toFixed(2), +q.z.toFixed(1)]; if (done(q)) { o.ok = true; break; } }
    I.clear(); I.hold('handbrake'); T.stepOnly(150); I.clear(); return o;
  };
  out.gate = drive(964, 2203.2, -Math.PI / 2, 40, 7, (q) => q.x < 910);
  out.exit = drive(914, 2206.8, Math.PI / 2, 40, 7, (q) => q.x > 951);
  out.along = drive(908, 2100, Math.PI, 60, 12, (q) => q.z > 2250);
  out.wall = drive(912, 2145, -Math.PI / 2, 6, 14, () => false); // ישר אל המים, במהירות: המעקה עוצר
  if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
  // האונייה יוצאת: הגשרון עולה קודם, והשער בראש הכבש נסגר
  const cr = T.api('city').cruise(); P.teleport(908, 2235, 0);
  let up = null, gone = null;
  for (let i = 0; i < 700; i++) { T.stepOnly(60); const q = cr.info(); if (up === null && q.amt < 0.02) up = q.phase; if (q.phase !== 'dock') { gone = { ...q }; break; } }
  out.up = up; out.gone = gone;
  P.teleport(903, cr.flap.z + 0.3, -Math.PI / 2); I.hold('up'); T.stepOnly(200); I.clear(); const p = P.position(); out.gateStop = [+p.x.toFixed(2), +p.y.toFixed(2)];
  T.stepOnly(60 * 60); out.away = 900 - cr.info().x;
  return out;
});
ok('הרציף רצוף: אותו גובה בכל מקום, גם מעל המים', r.holes.length === 0, JSON.stringify(r.holes.slice(0, 4)));
ok('המשטחים רשומים בגובה המצויר, ויש נקודה במפה', r.lift.every((v) => v >= 0.06 && v < 0.32) && r.poi, JSON.stringify(r.lift));
ok('הולכים לאורך כל הרציף, גם צמוד למעקה', r.foot.quay.ok && r.foot.quay.low > 1.7 && r.foot.quay.high < 1.95, JSON.stringify(r.foot.quay));
ok('נכנסים לאולם ממערב ויוצאים מצפון, בהליכה', r.foot.hall.ok, JSON.stringify(r.foot.hall));
ok('המעקה עוצר הולך רגל לפני המים', r.stop > 901.3 && r.stop < 902.2, r.stop.toFixed(2));
ok('האונייה צמודה לרציף ולא חודרת', r.ship.phase === 'dock' && r.gap > 0.75 && r.gap < 1.6, `מרווח ${r.gap.toFixed(2)} מ'`);
ok('עולים בכבש ובגשרון עד הדופן, וחוזרים', r.foot.board.ok && r.top > 4.3 && r.foot.board.high < 4.5 && r.foot.back.ok && r.foot.back.low > 1.7, JSON.stringify([r.foot.board, r.foot.back]));
ok('נוסעים יורדים ועולים', r.people.walkers > 0, `${r.people.walkers}`);
ok('נוסעים מהטיילת אל הרציף ובחזרה', c.in && c.gate.ok && c.gate.bump < 0.4 && c.exit.ok && c.exit.bump < 0.4, JSON.stringify([c.gate, c.exit]));
ok('נוסעים לאורך הרציף', c.along.ok && c.along.low > 1.6 && c.along.bump < 0.4, JSON.stringify(c.along));
ok('המעקה עוצר רכב שנוסע אל המים', c.wall.at[0] > 901 && c.wall.at[1] > 1.6, JSON.stringify(c.wall));
ok('הגשרון עולה לפני היציאה, והשער בראש הכבש סגור', c.up === 'dock' && c.gone && c.gone.amt < 0.02 && c.gateStop[0] > 901.9 && c.gateStop[1] > 4.2, JSON.stringify([c.up, c.gone, c.gateStop]));
ok('האונייה מתרחקת מהרציף', c.away > 60, `${c.away.toFixed(0)} מ'`);
ok('בלי שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); server.close?.();
console.log(fails ? `נכשלו ${fails}` : 'הכול עבר');
process.exit(fails ? 1 : 0);

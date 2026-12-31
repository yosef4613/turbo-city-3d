#!/usr/bin/env node
// הצפון (r8-north) כמו שחקן: נוסעים מהחווה עד הכפר והמצפה, הולכים על הרציף הלוך ושוב, המים, הדיג, המכולת, המשקפת, ה-GPS והראלי.
// node tests/city/north.mjs [--only drive,climb,pier,water,fish,shop,scope,gps,trail,rally] · TC3D_DIST — תיקיית הבנייה
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { NROADS, nroad, NPIER, TRAIL, LAKE, LOOK, HOUSES, shopFront, rallyGates } from '../../src/shared/north.js';
import { heightAt } from '../../src/shared/terrain.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const only = (process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : 'drive,climb,pier,water,fish,shop,scope,gps,trail').split(',');
heightAt(1700, -500); // הגבהים של הדרכים
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${server.url}?test&nosave&nomenu&tod=11&q=low&rq=low`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const has = (k) => only.includes(k);
// נהיגה במקשים לאורך קו: פונים אל נקודה שלפנינו, מאטים בעיקולים
const drive = (o) => page.evaluate(async (o) => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), I = T.input, W = T.api('world'); I.clear();
  if (P.vehicle()) P.exit(true);
  const a = o.pts[0], b = o.pts[1], vid = V.spawn(o.type || 'sedan', { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }, { driver: 'none' }); P.teleport(a[0] + 2.4, a[1], 0);
  P.enter(vid, true); T.stepOnly(30);
  if (o.before) { T.stepOnly(90); I.tap('mission'); T.step(4); for (let k = 0; k < 60; k++) { const a = T.api('missions').active(); o.card = !!(a && !a.scene && !a.intro && /הבנתי, יוצאים לדרך/.test(document.body.innerText)); if (o.card) break; T.stepOnly(30); T.step(3); } T.api('ui').closeBrief({ pending: true }); T.stepOnly(260); o.after = T.api('ui').briefOpen(); }
  const T0 = performance.now(); let i = 0, t = 0, off = 0, still = 0, top = 0, surf = {}, maxOff = 0; const held = { up: 0, down: 0, left: 0, right: 0 }, set = (k, on) => { if (on && !held[k]) { I.hold(k); held[k] = 1; } else if (!on && held[k]) { I.release(k); held[k] = 0; } };
  while (i < o.pts.length - 2 && t < o.max) {
    const p = P.position(), v = V.get(vid), sp = v.speed;
    let bd = 1e9, bi = i; for (let k = i; k < Math.min(o.pts.length, i + 14); k++) { const d = Math.hypot(o.pts[k][0] - v.x, o.pts[k][1] - v.z); if (d < bd) { bd = d; bi = k; } } i = bi; maxOff = Math.max(maxOff, bd); if (bd > 6) off++;
    const at = (n) => o.pts[Math.min(o.pts.length - 1, i + n)], q = at(2 + Math.round(sp / 7)), f = at(6 + Math.round(sp / 3)), ang = (g) => { const d = Math.atan2(g[0] - v.x, -(g[1] - v.z)) - v.heading; return Math.atan2(Math.sin(d), Math.cos(d)); };
    const e = ang(q), e2 = Math.abs(ang(f)), want = (o.v || 16) * (e2 > 0.7 ? 0.45 : e2 > 0.35 ? 0.65 : 1);
    set('left', e < -0.045); set('right', e > 0.045); set('up', sp < want); set('down', sp > want + 3);
    T.stepOnly(6); t += 6 / 60; still = sp < 0.6 && t > 4 ? still + 1 : 0; if (still > 40) break; if (performance.now() - T0 > 80000) break; top = Math.max(top, sp); const s = W.surfaceAt(v.x, v.z); surf[s] = (surf[s] || 0) + 1;
   
  }
  for (const k in held) set(k, false); const v = V.get(vid), r = { wall: Math.round((performance.now() - T0) / 1000), done: Math.round((100 * i) / (o.pts.length - 2)), t: Math.round(t), off, maxOff: Math.round(maxOff * 10) / 10, top: Math.round(top * 3.6), dmg: Math.round((v.damage || 0) * 100), at: [Math.round(v.x), Math.round(v.z)], y: Math.round(v.y * 10) / 10, surf, card: o.card, after: o.after };
  P.exit(true); V.despawn(vid); return r;
}, o);
const lane = (id, rev) => { const P = nroad(id).pts, o = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = rev ? -1 : 1; return [p[0] - ((b[1] - a[1]) / l) * 1.6 * s, p[1] + ((b[0] - a[0]) / l) * 1.6 * s]; }); return rev ? o.reverse() : o; };
console.log(`עלה אחרי ${Math.round(performance.now() / 1000)} שנ׳`);
if (has("drive")) {
  const up = await drive({ pts: [...lane('fields'), ...lane('forest').slice(3), ...lane('village').slice(3, -5)], max: 170 });
  ok('נוסעים מהחווה עד הכפר', up.done >= 98 && up.dmg < 6, JSON.stringify(up));
}
if (has('climb')) {
  const cl = await drive({ pts: lane('climb').slice(6, -3), max: 110, v: 13 }); ok('עולים אל המצפה', cl.done >= 98 && cl.y > 35, JSON.stringify(cl));
  const dn = await drive({ pts: lane('climb', true).slice(3, -8), max: 110, v: 13 }); ok('יורדים מהמצפה', dn.done >= 98, JSON.stringify(dn));
}
if (has('race')) { // המירוץ עצמו: G ליד השער, הקפה, תשלום ושיא; ואחר כך מוצע שוב
  const g = rallyGates(), all = [...nroad('rallyA').pts, ...nroad('rallyB').pts.slice(1), ...nroad('rallyC').pts.slice(1), ...nroad('rallyA').pts.slice(1, 14)], i0 = all.findIndex((q) => Math.hypot(q[0] - g[0].x, q[1] - g[0].z) < 3);
  const m0 = await page.evaluate(() => window.__TC3D.api('economy').money()), r = await drive({ pts: all.slice(i0), max: 230, v: 19, type: 'jeep', before: true });
  const e = await page.evaluate(() => { const T = window.__TC3D; T.stepOnly(400); const M = T.api('missions'); return { active: (M.active() || {}).id || null, money: T.api('economy').money(), snap: (T.state().missions.side || {}).races, txt: (document.body.innerText.match(/(מדליית|סיימת את הראלי)[^\n]*/) || [])[0] }; });
  ok('כרטיס ההסבר לפני הזינוק, ונסגר לפני שיוצאים', r.card === true && r.after === false, JSON.stringify([r.card, r.after]));
  ok('ראלי היער: מתחילים, מסיימים, מקבלים פרס', r.done >= 95 && e.money >= m0 + 650, JSON.stringify({ m0, r, e }));
}
if (has('rally')) {
  const pts = [...nroad('rallyA').pts, ...nroad('rallyB').pts.slice(1), ...nroad('rallyC').pts.slice(1)];
  for (const type of ['jeep', 'sedan']) { const r = await drive({ pts, max: 210, v: 17, type }); ok(`הקפה שלמה במסלול הראלי (${type})`, r.done >= 98, JSON.stringify(r)); }
  const w = await drive({ pts: nroad('woods').pts, max: 60, v: 15, type: 'jeep' }); ok('דרך היער', w.done >= 98, JSON.stringify(w));
}
// הליכה בקו ישר בין נקודות
const walk = (pts, max = 160) => page.evaluate(async ({ pts, max }) => {
  const T = window.__TC3D, P = T.api('player'), W = T.api('world'), I = T.input; I.clear(); if (P.vehicle()) P.exit(true);
  const out = { min: 1e9, max: -1e9, prog: [], under: 0 };
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = P.position(), a = i ? [p0.x, p0.z] : pts[0], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), h = Math.atan2(dx, -dz); P.teleport(a[0], a[1], h); T.stepOnly(6); I.hold('up'); if (pts.length > 3) I.hold('boost'); let u = 0;
    for (let k = 0; k < max && u < L - 0.5; k++) { T.stepOnly(10); const p = P.position(); u = Math.max(u, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / L); out.min = Math.min(out.min, p.y); out.max = Math.max(out.max, p.y); if (p.y < W.raycastGround(p.x, p.z) - 0.5) out.under++; if (k % 80 === 79) await new Promise((r) => setTimeout(r, 0)); }
    I.clear(); T.stepOnly(6); out.prog.push(Math.round((100 * u) / L));
  }
  const p = P.position(); out.at = [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10, Math.round(p.y * 10) / 10]; return out;
}, { pts, max });
const Q = NPIER, hx = Q.x1 - Q.headD + 1;
if (has('pier')) {
  const go = await walk([[Q.x0 + 7, Q.z], [hx, Q.z]]); ok('הולכים על הרציף עד הראש', go.prog[0] >= 97 && go.under === 0 && go.at[2] > LAKE.y + 0.4, JSON.stringify(go));
  const bk = await walk([[hx, Q.z], [Q.x0 + 7, Q.z]]); ok('וחוזרים לחוף', bk.prog[0] >= 97 && bk.min > LAKE.y + 0.4, JSON.stringify(bk));
  const sd = await walk([[(Q.x0 + Q.x1) / 2, Q.z], [(Q.x0 + Q.x1) / 2, Q.z + 8]], 14); ok('המעקה עוצר, לא נופלים', sd.at[1] < Q.z + Q.hw + 0.2 && sd.at[2] > LAKE.y + 0.4, JSON.stringify(sd));
  const en = await walk([[hx, Q.z], [hx, Q.z + 9]], 16); ok('קצה הראש: לא יורדים למים', en.at[2] > LAKE.y + 0.4, JSON.stringify(en));
}
if (has('trail')) { const T2 = TRAIL.filter((_, i) => i % 3 === 0 || i === TRAIL.length - 1), r = await walk(T2, 60); ok('שביל ההליכה סביב האגם, עד הכפר', r.prog.every((v) => v >= 90) && r.min > LAKE.y - 0.3, `${r.prog.length} קטעים, נתקעו: ${r.prog.map((v, i) => (v < 90 ? T2[i].map(Math.round) + "→" + T2[i + 1].map(Math.round) + " " + v + "%" : 0)).filter(Boolean)} · גובה ${r.min.toFixed(1)}–${r.max.toFixed(1)}`); }
if (has('water')) {
  const w = await walk([[LAKE.x, LAKE.z - LAKE.rz - 22], [LAKE.x, LAKE.z]], 60); ok('ברגל: משתכשכים ונעצרים ליד החוף', w.at[2] > LAKE.y - 0.6, JSON.stringify(w));
  const c = await page.evaluate(async ({ x, z }) => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'); const vid = V.spawn('sedan', { x, z, heading: Math.PI }, { driver: 'none' }); P.enter(vid, true); T.stepOnly(20); T.input.hold('up'); let wet = 0; for (let k = 0; k < 150; k++) { T.stepOnly(10); const v = V.get(vid); if (T.api('world').isWater(v.x, v.z)) wet++; if (wet > 3) T.input.clear(); if (k % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } T.input.clear(); T.stepOnly(200); const p = P.position(); return { wet, inWater: T.api('world').isWater(p.x, p.z), at: [Math.round(p.x), Math.round(p.z), Math.round(p.y * 10) / 10], err: T.errors() }; }, { x: LAKE.x + 20, z: LAKE.z - LAKE.rz - 40 });
  ok('רכב שנכנס לאגם חוזר ליבשה', c.wet > 0 && !c.inWater, JSON.stringify(c));
}
if (has('fish')) {
  const f = await page.evaluate(async ({ x, z }) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x, z, -Math.PI / 2); for (let i = 0; i < 40; i++) { T.step(6); await new Promise((r) => setTimeout(r, 40)); } const F = T.api('fishing'), txt = document.body.innerText; return { spot: F.near ? F.near() : null, prompt: /דוג|דיג/.test(txt), keys: Object.keys(F).slice(0, 40), y: P.position().y }; }, { x: hx, z: Q.z });
  ok('בקצה הרציף אפשר לדוג', f.prompt, JSON.stringify(f).slice(0, 400));
}
if (has('shop')) {
  const H = HOUSES.filter((h) => h.shop).map((h) => ({ shop: h.shop, name: h.name, ...shopFront(h) }));
  const list = await page.evaluate(() => { const I = window.__TC3D.api('city').inside(); const L = I.doors ? I.doors() : []; return L.filter((d) => (d.at ? d.at[1] : d.z) < 0).map((d) => ({ id: d.id, bid: d.bid, name: d.name, brand: d.brand, at: d.at || [d.x, d.z], out: d.out || [d.nx, d.nz] })); });
  ok('שלוש חנויות עם דלת בצפון', list.length === 3, JSON.stringify(list).slice(0, 500));
  const h0 = H[0], go = await page.evaluate(async ({ a, b }) => { // נכנסים בהליכה, קונים, ויוצאים בהליכה
    const T = window.__TC3D, P = T.api('player'), I = T.api('city').inside(), E = T.api('economy'), w = (n) => new Promise((r) => setTimeout(r, n)); if (P.vehicle()) P.exit(true); if (E.money() < 200) E.add(200, 'test');
    const k = 0.45, x = b[0] + (a[0] - b[0]) * k, z = b[1] + (a[1] - b[1]) * k; P.teleport(x, z, Math.atan2(b[0] - x, -(b[1] - z))); T.stepOnly(20); T.input.hold('up'); let n = 0; for (; n < 60 && !I.inside(); n++) { T.step(10); await w(60); } T.input.clear();
    for (let i = 0; i < 20; i++) { T.step(6); await w(40); } const inn = I.inside(), acts = I.actions ? I.actions().map((q) => q.id || q.text) : []; return { n, inn, acts: acts.slice(0, 8) };
  }, { a: h0.road, b: h0.door }); ok('נכנסים למכולת בהליכה', !!go.inn, JSON.stringify(go));
  if (go.inn) {
    const at = await page.evaluate(async () => { const T = window.__TC3D, I = T.api('city').inside(), a = I.actions().find((q) => q.id === 'shop'), w = () => new Promise((r) => setTimeout(r, 40)); for (let i = 0; i < 26 && !document.querySelector('.tcui .sh-buy'); i++) { const t = i * 2.4, d = (a.r || 1.5) * 0.9 * Math.sqrt(i / 26); try { if (I.walkTo(a.x + Math.cos(t) * d, a.z + Math.sin(t) * d, 0) === false) continue; } catch { continue; } T.step(4); T.input.tap('action'); T.step(8); await w(); } return { m: T.api('economy').money(), open: !!document.querySelector('.tcui .sh-buy') }; });
    if (at.open) { await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(600); await page.locator('.tcui .sh-buy').first().click({ timeout: 8000 }).catch(() => {}); } // ב-480×270 הכרטיסים מכסים את הכפתור
    const m2 = await page.evaluate(() => { const T = window.__TC3D; T.step(10); return T.api('economy').money(); }); ok('קונים במכולת והכסף יורד', at.open && m2 < at.m, JSON.stringify({ ...at, m2 }));
    const out = await page.evaluate(async () => { const T = window.__TC3D, I = T.api('city').inside(); T.api('ui').closeChoice && T.api('ui').closeChoice(); T.step(5); await I.exit(); for (let i = 0; i < 25 && I.inside(); i++) { T.step(6); await new Promise((r) => setTimeout(r, 40)); } const p = T.api('player').position(); return { inn: I.inside(), at: [Math.round(p.x), Math.round(p.z), Math.round(p.y * 10) / 10] }; }); ok('יוצאים אל הכפר', !out.inn && out.at[1] < -700, JSON.stringify(out));
  }
  for (const h of H) { const d = list.find((q) => Math.hypot(q.at[0] - h.door[0], q.at[1] - h.door[1]) < 6); ok(`${h.name}: הדלת בקצה השביל`, !!d, d ? JSON.stringify(d.at) : JSON.stringify(h.door)); }
}
if (has('scope')) {
  const s = await page.evaluate(async ({ x, z }) => { const T = window.__TC3D, P = T.api('player'); if (P.vehicle()) P.exit(true); P.teleport(x, z - 0.9, Math.PI); T.step(30); for (let i = 0; i < 12; i++) { T.step(8); await new Promise((r) => setTimeout(r, 15)); } const a = document.body.innerText.includes('משקפת'); T.input.tap('action'); T.step(12); const N = T.api('city').north(), on = N.info().scope; T.input.hold('right'); T.step(40); T.input.clear(); const txt = document.body.innerText; T.step(20); T.input.tap('action'); T.step(12); return { a, on, off: N.info().scope, name: (txt.match(/(אגם הצפון|כפר האגם|חוות טורבו|מגדל הרקיע|מגדלי התאומים|המשקפת)[^\n]*/) || [])[0], ctl: P.controlEnabled() }; }, LOOK.scopes[0]);
  ok('המשקפת: F פותח, F סוגר', s.a && s.on && !s.off && s.ctl, JSON.stringify(s));
}
if (has('gps')) {
  const g = await page.evaluate(async () => { const T = window.__TC3D, U = T.api('ui'), W = T.api('world'); T.api('player').teleport(1990, 1500, 0); T.step(10); const o = {}; for (const id of ['north_lake', 'north_village', 'north_lookout', 'north_rally']) { const p = W.poi(id); U.setGps({ x: p.x, z: p.z }, { user: true }); T.step(10); const r = T.state().ui.gps; o[id] = r && [r.len, r.onRoads]; } U.setGps(null, { user: true }); return o; });
  ok('GPS מהעיר מגיע לכל ארבעת המקומות', Object.values(g).every((q) => q && q[0] > 1900 && q[1]), JSON.stringify(g));
}
if (has('folk')) {
  const f = await page.evaluate(async ({ x, z }) => { const T = window.__TC3D, P = T.api('player'), N = T.api('city').north; if (P.vehicle()) P.exit(true); P.teleport(x + 12, z + 20, 0); T.setTime(11); T.step(8); T.step(80); T.step(2); const day = N().info().people; T.setTime(23); T.step(80); T.step(2); const night = N().info().people; T.setTime(11); T.step(10); return { day, night, info: N().info() }; }, { x: 1745, z: -716 });
  ok('אנשים בכפר ביום, ובלילה הולכים הביתה', f.day >= 8 && f.night === 0, JSON.stringify(f));
  ok('שערים, פניות עם סרט וצופים בראלי', f.info.gates === 12 && f.info.bends >= 5 && f.info.fans >= 12, JSON.stringify([f.info.gates, f.info.bends, f.info.fans]));
}
if (has('wild')) {
  const herd = async (i) => page.evaluate(async (i) => { // נוסעים בג'יפ ישר אל תוך העדר, שלוש פעמים מכיוונים שונים
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), A = T.api('animals').wild(), I = T.input; T.setTime(11); const h = A.info().herds[i], runs = []; if (P.vehicle()) P.exit(true);
    for (const a of [0.4, 2.6, 4.6]) {
      const x = h.x + Math.cos(a) * 42, z = h.z + Math.sin(a) * 42, vid = V.spawn('jeep', { x, z, heading: Math.atan2(h.x - x, -(h.z - z)) }, { driver: 'none' }); P.enter(vid, true); T.stepOnly(20); A.reset(); I.hold('up'); let min = 99, moved = 0; const s0 = A.info().herds[i].list.map((q) => [q.x, q.z]);
      for (let k = 0; k < 40; k++) { T.stepOnly(8); const v = V.get(vid), l = A.info().herds[i].list; for (const q of l) min = Math.min(min, Math.hypot(q.x - v.x, q.z - v.z)); }
      I.clear(); A.info().herds[i].list.forEach((q, j) => { if (Math.hypot(q.x - s0[j][0], q.z - s0[j][1]) > 8) moved++; }); runs.push({ min: Math.round(min * 10) / 10, moved }); P.exit(true); V.despawn(vid); T.stepOnly(30); }
    return { kind: h.kind, on: A.info().herds[i].on, runs };
  }, i);
  for (const i of [0, 1]) { const r = await herd(i); ok(`רכב נכנס לעדר (${r.kind}): בורחים, אף אחד לא נפגע`, r.on && r.runs.every((q) => q.min > 1.9) && r.runs.filter((q) => q.moved >= 2).length >= 2, JSON.stringify(r)); }
  const m = await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), A = T.api('animals').wild(); if (P.vehicle()) P.exit(true); const at = (x, z, tod, n = 40) => { P.teleport(x, z, 0); T.setTime(tod); T.step(n); return A.info(); };
    const o = {}, g = at(2012, -200, 11); o.day = [g.draws, g.counts.gazelle]; o.photo = T.api('animals').photoList(2012, -240, 200).filter((q) => q.kind === 'gazelle').length; for (let i = 0; i < 6; i++) T.stepOnly(600); T.setTime(23); for (let i = 0; i < 6; i++) T.stepOnly(400); T.setTime(23); T.step(30); o.night = A.info().herds[0].list.filter((q) => q.mix > 0.9).length;
    const l = at(1812, -414, 23); o.lake = [l.draws, l.counts.firefly]; const c = at(1961, 1760, 11); o.city = c.draws; A.migrate(); T.step(400); const f = A.info(); o.flock = [f.season, f.flock, f.draws]; o.shape = ['ibex', 'gazelle', 'eagle', 'stork', 'hoopoe', 'owl', 'fox', 'hedgehog'].every((k) => !!T.api('animals').photoShape(k)); return o; });
  ok('עד 3 קריאות ציור בצפון, אפס בעיר; בלילה שוכבים', m.day[0] <= 3 && m.day[1] === 5 && m.lake[0] <= 3 && m.lake[1] > 5 && m.city === 0 && m.night >= 3 && m.photo === 5 && m.shape, JSON.stringify(m));
}
const er = await page.evaluate(() => JSON.stringify(window.__TC3D.errors())); ok('בלי שגיאות', !errs.length && er === '{}', errs.join(' | ') + ' ' + er.slice(0, 400));
void rallyGates; void NROADS;
await browser.close(); server.close && server.close(); console.log(bad ? `נכשלו: ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

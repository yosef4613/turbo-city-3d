#!/usr/bin/env node
// הגשרים הגדולים (r4-bridges): גשר המיתרים על המסילה וגשר המגדלים הנפתח בפתח הנמל. צריך dist בנוי (או TC3D_DIST).
//   node tests/city/bigbridges.mjs [--only data,cross,cycle,player,mission,cable] [--shots <dir>]
// data   — בלי דפדפן: הכביש החדש, השיפועים, המרווח לאוניות, נתיבי האוניות לא נוגעים במגדלים וברציף.
// cross  — גשר המגדלים מקצה לקצה, הלוך ושוב, ברגל וברכב; המעקה עוצר משני הצדדים.
// cycle  — מחזור מלא: אונייה מבקשת → פעמון ורמזור → מחסום → התנועה עוצרת → הכנפיים עולות → עוברת → יורדות → התנועה ממשיכה.
// player — עומד על הכנף: לא עולה; בקצה כנף מורמת: לא נלכד ולא נופל לקרקע; קפיצה מעל הפתח; נפילה למים → חילוץ.
// mission— לא נפתח במרדף, במשימה שעוברת כאן, או לפני שעבר המרווח; ונפתח כשהמשימה בנויה על זה.
// cable  — גשר המיתרים: קיים, במצב תקין וברחוק/קרוב. ההליכה, הרכבת והמעבר מתחתיו — tests/city/cablebridge_probe.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { TB, extendWorld } from '../../src/shared/bigbridges.js';
import { SPOTS, craneIn, craneOut, southIn, southOut, unberthTurn, berthTurn } from '../../src/systems/port/routes.js';
import { shipSize } from '../../src/systems/port/sizes.js';
import { heightAt, isWater } from '../../src/shared/terrain.js';
import { chaikin, makePath, samplePath } from '../../src/systems/traffic/geo.js';
import { prepareRoads } from '../../src/systems/city/roads.js';
import { makeDeckFn, BRIDGE_REPORT } from '../../src/systems/city/bridges.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ONLY = arg('--only', 'data,cross,cycle,player,mission,cable').split(',');
const SHOTS = process.argv.includes('--shots') ? path.resolve(arg('--shots')) : null;
let fails = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const f1 = (x) => (Number.isFinite(x) ? (+x).toFixed(1) : String(x));

// ---------- data ----------
if (ONLY.includes('data')) {
  const dir = path.join(ROOT, 'data', 'world');
  const W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
  for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));
  const n0 = W.roads.edges.length, S = W.paths.ships;
  const bb = extendWorld(W);
  ok('הכביש החדש נוסף לעולם (4 קשתות, 3 צמתים)', bb && W.roads.edges.length === n0 + 4, JSON.stringify(bb));
  ok('הרצה שנייה לא מוסיפה שוב', extendWorld(W) === bb && W.roads.edges.length === n0 + 4);
  ok('מזהי הצמתים = האינדקס, וכל קשת מתחילה ונגמרת בצומת שלה', W.roads.nodes.every((q, i) => q.id === i) && W.roads.edges.every((e) => { const a = W.roads.nodes[e.a], b = W.roads.nodes[e.b], p = e.pts[0], q = e.pts[e.pts.length - 1]; return Math.hypot(a.x - p[0], a.z - p[1]) < 0.6 && Math.hypot(b.x - q[0], b.z - q[1]) < 0.6; }));
  const pip = (x, z, p) => { let o = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
  let hit = 0; for (const id of bb.edges) { const e = W.roads.edges.find((q) => q.id === id); for (const [x, z] of e.pts) for (const b of W.buildings) if (Math.abs(b.poly[0][0] - x) < 90 && Math.abs(b.poly[0][1] - z) < 90) for (let k = 0; k < 12; k++) if (pip(x + Math.cos(k / 1.91) * 8.3, z + Math.sin(k / 1.91) * 8.3, b.poly)) hit++; }
  ok('הכביש והמדרכות לא נוגעים באף בניין', hit === 0, String(hit));
  const net = prepareRoads(W, { H: heightAt, district: (x, z) => { for (const d of W.districts) if (pip(x, z, d.poly)) return d.id; return 'rural'; }, deckY: makeDeckFn(W, heightAt) });
  const rep = BRIDGE_REPORT.find((b) => b.type === 'bascule');
  ok('פרופיל: שיפוע ≤ 6.5%, מרווח סגור ≥ 6.5 מ\'', rep && rep.grade <= 6.6 && rep.clear >= TB.clear, JSON.stringify(rep));
  const q = net.E.find((x) => x.e.id === bb.bridgeEdge), gap = q.draw.filter((p) => p.gap).map((p) => p.deck);
  ok('הסיפון ישר לגמרי בין הצירים', gap.length > 3 && Math.max(...gap) - Math.min(...gap) < 0.03, f1(gap[0]));
  void S;
  const o = {}, ah = {}, HP = {}, LIST = [];
  for (const [kind, he] of [['container', 'נשר הים'], ['feeder', 'כנף השחר']]) { const { L, B } = shipSize(kind); HP[kind + 'In'] = craneIn(SPOTS.crane[0]); HP[kind + 'Out'] = craneOut(); LIST.push([kind + 'In', L, B, he + ' נכנסת'], [kind + 'Out', L, B, he + ' יוצאת']); }
  for (const [kind, he] of [['tanker', 'אורה'], ['bulk', 'אסם'], ['roro', 'גלי הכרמל']]) { const { L, B } = shipSize(kind); SPOTS.south.forEach((q, i) => { HP[kind + i + 'In'] = southIn(q, L, B); LIST.push([kind + i + 'In', L, B, `${he} נכנסת ממעגן ${i + 1}`]); }); HP[kind + 'Out'] = southOut(L, B); LIST.push([kind + 'Out', L, B, he + ' יוצאת']); }
  for (const [k, L, B, he] of LIST) {
    const p = makePath(chaikin(HP[k], 3)); let mn = 99, dry = 0, G = 0;
    for (let s = 0; s < p.L; s++) { samplePath(p, s, o); if (Math.abs(o.x - TB.x) < 0.6) { G = s; break; } }
    for (let s = 0; s < p.L; s++) {
      samplePath(p, s, o); if (o.x < 700) continue;
      samplePath(p, s + Math.max(25, L * 0.3), ah);
      let h = o.h + Math.atan2(Math.sin(ah.h - o.h), Math.cos(ah.h - o.h)) * 0.5; const end = G - L / 2 - 30;
      if (k.endsWith('Out') && s < end) { const h0 = /container|feeder/.test(k) ? 0 : Math.PI; h = h0 + Math.atan2(Math.sin(h - h0), Math.cos(h - h0)) * unberthTurn(s, end); }
      if (k.endsWith('In')) { const hb = /container|feeder/.test(k) ? 0 : Math.PI; h += Math.atan2(Math.sin(hb - h), Math.cos(hb - h)) * berthTurn(p.L - s); }
      const fx = Math.sin(h), fz = -Math.cos(h);
      for (let a = -L / 2; a <= L / 2; a += 3) for (const b0 of [-B / 2, B / 2]) { const b = Math.abs(a) > L * 0.4 ? b0 * 0.6 : b0, x = o.x + fx * a - fz * b, z = o.z + fz * a + fx * b; if (Math.abs(x - TB.x) < 15) mn = Math.min(mn, TB.half - Math.abs(z - TB.zc)); if (!isWater(x, z)) dry++; }
    }
    ok(`נתיב: ${he} — עוברת בפתח בלי לגעת במגדלים (≥3 מ') ולא עולה על היבשה`, mn >= 3 && dry === 0, `מרווח ${f1(mn)} מ', על יבשה ${dry}`);
  }
}

const needBrowser = ONLY.some((x) => x !== 'data');
if (needBrowser) {
  const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (query) => {
    const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 320, height: 180 }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /גשר|הגשרים/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${server.url}?test&${query}`);
    await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
    // עזרים בדף
    await page.evaluate(() => {
      const T = window.__TC3D;
      window.B = () => T.api('city').bigbridges().tower;
      // מחכים שיוסף יישב והבלם ישוחרר (הכניסה לרכב נמשכת כמה שניות גם אחרי mode = drive)
      window.board = (vid) => { const P = T.api('player'), V = T.api('vehicles'); for (let i = 0; i < 40 && P.mode() !== 'foot'; i++) { P.exit(); T.stepOnly(15); } const g = V.get(vid); P.teleport(g.x + Math.cos(g.heading) * -2.2, g.z + Math.sin(g.heading) * -2.2, g.heading); T.stepOnly(10); P.enter(vid); window.ready(vid); };
      window.ready = (vid) => { const V = T.api('vehicles'), P = T.api('player'); for (let i = 0; i < 80 && (P.mode() !== 'drive' || P.vehicle() !== vid); i++) T.stepOnly(15); T.stepOnly(60); };
      window.noPolice = () => { T.api('police').setEnabled(false); T.stepOnly(5); for (const v of T.api('vehicles').list()) if (/police/.test(v.type)) T.api('vehicles').despawn(v.id); };
      window.fleet = () => T.api('traffic') && T.state().traffic.transit.fleet;
      // מריץ עד שהמצב st (או עד max שניות); every(info) — נקרא בכל רבע שנייה
      window.until = (st, max, every, dt = 0.5) => { let t = 0; for (; t < max; t += dt) { T.stepOnly(Math.round(dt * 60)); const i = window.B().info(); if (every) every(i, t); if (typeof st === 'function' ? st(i) : i.state === st) return { t, i }; } return { t: -1, i: window.B().info() }; };
    });
    return page;
  };
  const shot = async (page, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate(() => window.__TC3D.render()); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 80 }); };
  const t0 = Date.now();
  const page = await open('tod=11');
  console.log(`  (עלה ב-${Math.round((Date.now() - t0) / 1000)} שנ')`);
  const base = await page.evaluate(() => { const T = window.__TC3D, C = T.api('city'); T.step(2); const b = C.bigbridges(); return { st: T.statuses(), parts: b ? Object.keys(b) : null, info: b && b.tower ? b.tower.info() : null, lanes: T.api('traffic').count(), contract: T.contract(), poi: T.api('world').poi('harbor_bridge') }; });
  ok('הגשר קיים, סגור לאוניות ופתוח לתנועה', base.info && base.info.state === 'closed' && !base.info.closed, JSON.stringify(base.info));
  ok('חוזה ה-api שלם', Object.keys(base.contract || {}).length === 0, JSON.stringify(base.contract));
  ok('מקום במפה: גשר המגדלים', !!base.poi, base.poi && base.poi.name);

  if (ONLY.includes('cross')) {
    const r = await page.evaluate((TB) => {
      const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), I = T.input, out = { foot: [], car: [], rail: [] };
      T.api('traffic').setDensity(0); T.api('traffic').clearArea(TB.x, TB.zc, 500);
      if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); }
      const run = (z0, z1, x, h) => {
        P.teleport(x, z0, h); T.stepOnly(20); I.hold('up'); I.hold('boost');
        const o = { from: z0, dy: 0, dx: 0, t: 0, z: z0 }; const sg = Math.sign(z1 - z0);
        for (; o.t < 150; o.t += 0.5) { T.stepOnly(30); const p = P.position(); o.dy = Math.max(o.dy, Math.abs(p.y - W.raycastGround(p.x, p.z))); o.dx = Math.max(o.dx, Math.abs(p.x - x)); o.low = Math.min(o.low ?? 99, p.y); o.z = p.z; if ((p.z - z1) * sg >= 0) { o.ok = true; break; } }
        I.clear(); return o;
      };
      out.foot.push(run(TB.z0 - 6, TB.z1 + 6, TB.x + 6.8, Math.PI), run(TB.z1 + 6, TB.z0 - 6, TB.x - 6.8, 0));
      // המעקה: רצים הצידה בשלושה מקומות (קשתות, שרשראות, כנף, מגדל) לשני הצדדים
      for (const z of [2650, 2800, TB.hingeN + 11, TB.towerN, 2960]) for (const s of [-1, 1]) { P.teleport(TB.x + s * 5, z, s > 0 ? Math.PI / 2 : -Math.PI / 2); T.stepOnly(10); I.hold('up'); I.hold('boost'); T.stepOnly(150); I.clear(); const p = P.position(); out.rail.push([z, +(Math.abs(p.x - TB.x)).toFixed(2), +p.y.toFixed(2)]); }
      const id = V.spawn('sedan', { x: TB.x - 2.7, z: TB.z0 - 4, heading: Math.PI }, {}), vid = id && id.id ? id.id : id; window.board(vid); out.mode = P.vehicle() === vid; window.noPolice();
      const drive = (z0, z1, x, h) => {
        window.until('closed', 200); window.B().postpone(); // בלי פתיחה לאונייה באמצע החצייה
        V.teleport(vid, { x, z: z0, heading: h }); T.stepOnly(40); const sg = Math.sign(z1 - z0), o = { from: z0, vMax: 0, bump: 0, t: 0, path: [] };
        for (; o.t < 60; o.t += 0.1) { const g = V.get(vid); if (Math.abs(g.speed) > 19) I.release('up'); else I.hold('up'); T.stepOnly(6); const q = V.get(vid); o.vMax = Math.max(o.vMax, Math.abs(q.speed)); const d = q.y - W.raycastGround(q.x, q.z); if (Math.abs(d) > o.bump && o.t > 1) { o.bump = Math.abs(d); o.bumpAt = [+q.z.toFixed(1), +q.y.toFixed(2)]; } // השנייה הראשונה — הרכב מתיישב אחרי ההצבה
          o.dx = Math.max(o.dx || 0, Math.abs(q.x - x)); o.z = q.z; if (Math.round(o.t * 10) % 40 === 0) o.path.push([+q.x.toFixed(1), +q.z.toFixed(0)]); if (!o.hit && Math.abs(q.x - x) > 0.8) o.hit = { at: [+q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1), +q.speed.toFixed(1)], near: V.list().filter((v) => v.id !== vid && Math.hypot(v.x - q.x, v.z - q.z) < 14).map((v) => [v.type, v.driver, +v.x.toFixed(1), +v.z.toFixed(1)]) }; if ((q.z - z1) * sg >= 0) { o.ok = true; break; } }
        I.clear(); I.hold('handbrake'); T.stepOnly(120); I.clear(); return o;
      };
      out.car.push(drive(TB.z0 + 2, TB.z1 - 4, TB.x - 2.7, Math.PI), drive(TB.z1 - 2, TB.z0 + 4, TB.x + 2.7, 0));
      P.exit(); T.stepOnly(150); V.despawn(vid); T.api('traffic').setDensity(1); T.api('police').setEnabled(true);
      return out;
    }, TB);
    ok('ברגל מגדה לגדה, הלוך ושוב, על המדרכה', r.foot.every((q) => q.ok && q.dy < 0.3 && q.low > 2.4), JSON.stringify(r.foot));
    ok('המעקה עוצר משני הצדדים בכל הגשר', r.rail.every((q) => q[1] < 8.4 && q[2] > 3), JSON.stringify(r.rail));
    ok('ברכב מגדה לגדה, הלוך ושוב, בלי מדרגות', r.car.every((q) => q.ok && q.bump < 0.35 && q.dx < 2.5), JSON.stringify(r.car));
  }

  if (ONLY.includes('cycle')) {
    // השחקן ליד הגשר (שתהיה תנועה), והאונייה הראשונה שמבקשת
    const r = await page.evaluate((TB) => {
      const T = window.__TC3D; T.api('player').teleport(TB.x - 7, TB.stopN - 60, Math.PI); T.stepOnly(60);
      const out = { maxInZone: 0, crossed: 0, stopped: 0, shipIn: null, ang: 0, minShipAng: 9, seq: [] };
      const w = window.until((i) => i.state !== 'closed', 900, null, 2);
      out.wait = w.t; out.first = w.i;
      if (w.t < 0) return out;
      const vl = [];
      const done = window.until('closed', 420, (i) => {
        out.ang = Math.max(out.ang, i.angle);
        const last = out.seq[out.seq.length - 1]; if (last !== i.state) out.seq.push(i.state);
        const L = T.api('vehicles').list().filter((v) => Math.abs(v.x - TB.x) < 9 && v.z > TB.z0 && v.z < TB.z1);
        if (i.angle > 0.02) { const z = L.filter((v) => v.z > TB.hingeN - 1 && v.z < TB.hingeS + 1).length; out.maxInZone = Math.max(out.maxInZone, z); if (z && !out.who) out.who = { st: i.state, ang: i.angle, occ: i.occ, v: L.filter((v) => v.z > TB.hingeN - 1 && v.z < TB.hingeS + 1).map((v) => [v.id, v.type, v.driver, +v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1), +v.speed.toFixed(1)]) }; }
        if (i.state === 'opened' || i.state === 'raising') out.stopped = Math.max(out.stopped, L.filter((v) => Math.abs(v.speed) < 0.5).length);
        for (const s of window.fleet()) if (Math.abs(s.x - TB.x) < 45 && /container|feeder|tanker|bulk|roro/.test(s.kind) && s.ph === 'move') { out.shipIn = s.name; out.minShipAng = Math.min(out.minShipAng, i.angle); }
      });
      out.dur = done.t; out.end = done.i;
      // אחרי הפתיחה: התנועה חוצה שוב
      const before = new Map(T.api('vehicles').list().filter((v) => Math.abs(v.x - TB.x) < 9 && v.z > TB.z0 && v.z < TB.z1).map((v) => [v.id, Math.sign(v.z - TB.zc)]));
      for (let k = 0; k < 40; k++) { T.stepOnly(90); for (const v of T.api('vehicles').list()) if (before.has(v.id) && Math.abs(v.x - TB.x) < 9 && Math.sign(v.z - TB.zc) !== before.get(v.id)) { out.crossed++; before.delete(v.id); } }
      out.onBridge = before.size + out.crossed;
      if (!out.crossed) out.stuck = T.api('vehicles').list().filter((v) => Math.abs(v.x - TB.x) < 12 && v.z > TB.z0 - 30 && v.z < TB.z1 + 30).map((v) => [v.id, v.type, v.driver, +v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1), +v.speed.toFixed(1), +v.heading.toFixed(2)]);
      return out;
    }, TB);
    ok('אונייה מבקשת והגשר מתחיל מחזור לבד', r.wait >= 0, `אחרי ${r.wait} שנ' · ${JSON.stringify(r.first && r.first.req)}`);
    r.seq = r.end ? r.end.log.map((q) => q[1]) : r.seq;
    ok('הסדר: פעמון → מחסום → פינוי → עולות → פתוח → יורדות → מחסום עולה → סגור', r.seq.join() === 'bell,gates-down,clearing,raising,opened,lowering,gates-up,closed', r.seq.join(' → '));
    ok('הכנפיים נפתחות עד הסוף (75°+)', r.ang > 1.3, f1((r.ang * 180) / Math.PI) + '°');
    ok('אונייה עברה, ורק כשהכנפיים למעלה (≥70°)', !!r.shipIn && r.minShipAng > 1.2, `${r.shipIn} · זווית מזערית ${f1((r.minShipAng * 180) / Math.PI)}°`);
    ok('אף רכב על הכנפיים בזמן שהן מורמות', r.maxInZone === 0, r.maxInZone + (r.who ? ' ' + JSON.stringify(r.who) : ''));
    ok('התנועה עצרה במחסום', r.stopped >= 1, `${r.stopped} רכבים עמדו`);
    ok('המחזור נגמר תוך 4 דקות', r.dur > 30 && r.dur < 240, `${r.dur} שנ'`);
    ok('אחרי הסגירה התנועה חוצה שוב', r.crossed >= 1, `${r.crossed} מתוך ${r.onBridge}` + (r.stuck ? ' ' + JSON.stringify(r.stuck) : ''));
    const g = await page.evaluate(() => { const T = window.__TC3D; let o = 0; const w = window.until((i) => i.state !== 'closed', 150, null, 5); return { t: w.t, since: w.i.sinceLast }; });
    ok('לא נפתח שוב בדקות שאחרי', g.t < 0, JSON.stringify(g));
  }

  if (ONLY.includes('player')) {
    const r = await page.evaluate((TB) => {
      const T = window.__TC3D, P = T.api('player'), b = window.B(), out = {};
      window.until('closed', 300);
      // 1. עומד על הכנף: לא עולה
      if (P.vehicle && P.vehicle()) { try { P.exit && P.exit(); } catch { /* */ } }
      T.stepOnly(120);
      P.teleport(TB.x + 6.8, TB.hingeN + 12, 0); T.stepOnly(30);
      out.mode = P.mode(); const p0 = P.position(); out.y0 = p0.y;
      b.request('story'); let mx = 0; window.until((i) => i.state === 'closed', 75, (i) => { mx = Math.max(mx, i.angle); });
      const p1 = P.position(); out.standing = { maxAng: mx, y: p1.y, dz: p1.z - p0.z, why: b.info().why, st: b.info().state };
      P.teleport(TB.x + 6.8, TB.stopN - 30, 0); window.until('closed', 60); 
      return out;
    }, TB);
    ok('עומד על הכנף: הכנפיים לא עולות, והוא נשאר על הסיפון', r.standing.maxAng < 0.001 && Math.abs(r.standing.y - r.y0) < 0.2, JSON.stringify(r));
  }
  if (ONLY.includes('player')) {
    const r = await page.evaluate((TB) => {
      const T = window.__TC3D, P = T.api('player'), b = window.B(), V = T.api('vehicles'), W = T.api('world'), I = T.input, out = {};
      window.noPolice(); // בלי ניידת סיור שעומדת בדרך
      const closed = () => { P.teleport(TB.x - 5, TB.stopN - 120, 0); I.clear(); window.until('closed', 120); };
      const Y0 = b.info().deck;
      // 2. נכנס לכנף מורמת (פרץ את המחסום ברגל): הכנפיים מחכות, ואז יורדות איתו בעדינות
      closed(); b.request('story'); window.until((i) => i.state === 'raising' && i.angle > 0.3, 60, null, 0.1);
      P.teleport(TB.x + 6.5, TB.hingeN + 9, 0); T.stepOnly(6);
      const a0 = b.info().angle, y1 = P.position().y; let grow = 0, minAbove = 9;
      const low = window.until((i) => i.angle < 0.001, 40, (i) => { grow = Math.max(grow, i.angle - a0); const p = P.position(); minAbove = Math.min(minAbove, p.y - W.raycastGround(p.x, p.z)); }, 0.1);
      out.hold = { a0, y1, grow, minAbove, down: low.t, y: P.position().y, wet: W.raycastGround(P.position().x, P.position().z) };
      // 3. עומד ליד הציר כשהכנף זקופה: הקיר עוצר, לא עוברים דרכו ולא נופלים
      closed(); b.request('story'); window.until('opened', 90, null, 0.25);
      P.teleport(TB.x + 1, TB.hingeN - 3, Math.PI); T.stepOnly(10); const cam = T.api('render').camera(); void cam;
      let zMax = -1e9, yMin = 9e9, xM = 0;
      // (הגשר פתוח רק כמה שניות בלי אונייה: דוחפים אל הכנף ואל הקירות כל עוד היא זקופה)
      for (const h of [Math.PI, Math.PI / 2, -Math.PI / 2]) { P.teleport(TB.x + 1, TB.hingeN - 3, h); T.stepOnly(3); I.hold('up'); I.hold('boost'); for (let i = 0; i < 8 && b.info().angle > 0.7; i++) { T.stepOnly(10); const p = P.position(); zMax = Math.max(zMax, p.z); yMin = Math.min(yMin, p.y); xM = Math.max(xM, Math.abs(p.x - TB.x)); } I.clear(); }
      out.wall = { zMax: zMax - TB.hingeN, yMin, y0: Y0, xM };
      // 4. קפיצה: מכונית ספורט מהצפון, הכנפיים באמצע העלייה
      const jump = (type, dist, angStart, boost, brake) => {
        closed(); T.api('traffic').setDensity(0); T.api('traffic').clearArea(TB.x, TB.zc, 400); // הקפיצה — בלי תור של רכבים בדרך
        if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); closed(); }
        const id = V.spawn(type, { x: TB.x - 2.7, z: TB.hingeN - dist, heading: Math.PI }, {}) ; const vid = id && id.id ? id.id : id;
        window.board(vid);
        V.teleport && V.teleport(vid, { x: TB.x - 2.7, z: TB.hingeN - dist, heading: Math.PI }); T.stepOnly(30);
        b.request('story');
        window.until((i) => i.state === 'raising' && i.angle >= angStart, 60, null, 0.05);
        I.hold('up'); if (boost) I.hold('boost');
        const o = { type, ang: 0, v: 0, air: 0, minGap: 9e9, landed: false, z: 0, path: [] };
        for (let i = 0; i < 220; i++) {
          if (brake) { const g0 = V.get(vid); if (g0 && Math.abs(g0.speed) > brake) I.release('up'); else I.hold('up'); }
          T.stepOnly(6); const g = V.get(vid); if (!g) break;
          if (g.z > TB.hingeN - 2 && g.z < TB.hingeS + 2) { o.ang = Math.max(o.ang, b.info().angle); o.v = Math.max(o.v, Math.abs(g.speed)); o.minGap = Math.min(o.minGap, g.y - Y0); if (W.raycastGround(g.x, g.z) < 1) o.air++; }
          if (i % 5 === 0) o.path.push([+g.x.toFixed(1), +g.z.toFixed(1), +g.y.toFixed(1), +g.speed.toFixed(1)]);
          if (g.z > TB.stopS + 4) { o.landed = true; I.clear(); break; }
          if (g.y < 2) { o.fell = true; I.clear(); break; }
        }
        const g = V.get(vid); o.z = g ? g.z : null; o.y = g ? g.y : null; I.clear();
        return [o, vid];
      };
      let [j1, id1] = jump('sport', 105, 0.02, true); out.jump = j1;
      I.hold('handbrake'); T.stepOnly(120); I.clear();
      // 5. לאט מדי: נופלים למים, והחילוץ מחזיר לכביש
      // (עד 35° הפתח צר, וגם מכונית משפחתית עוברת; מעל — קיר. לכן מציבים את הרכב ישר בתוך הפתח הפתוח)
      closed(); b.request('story'); window.until('opened', 90, null, 0.25);
      P.teleport(TB.x, TB.zc, Math.PI); T.stepOnly(30); { const p = P.position(); out.fall = { fell: p.y < 2, landed: false, y: p.y, mode: P.mode(), st: b.info().state }; }
      let rescued = -1; for (let i = 0; i < 60; i++) { T.stepOnly(30); const p = P.position(); if (p.y > 1 && !(W.isWater(p.x, p.z) && W.raycastGround(p.x, p.z) < 1)) { rescued = i / 2; if (i > 6) break; } else rescued = -1; }
      const p = P.position(); out.rescue = { rescued, p, road: T.api('city').nearestRoad(p.x, p.z, 60) };
      closed(); T.api('traffic').setDensity(1); T.api('police').setEnabled(true);
      return out;
    }, TB);
    ok('עלה על כנף מורמת: היא עוצרת, ואז יורדת איתו חזרה — והוא על הסיפון', r.hold.grow < 0.02 && r.hold.down > 0 && r.hold.minAbove > -0.35 && Math.abs(r.hold.y - r.hold.wet) < 0.3, JSON.stringify(r.hold));
    ok('כנף זקופה היא קיר: לא עוברים דרכה ולא נופלים', r.wall.zMax < 0.2 && r.wall.xM < 8.2 && r.wall.yMin > r.wall.y0 - 0.6, JSON.stringify(r.wall));
    ok('קפיצה נועזת: מכונית ספורט עפה מעל הפתח ונוחתת בצד השני', r.jump.landed && r.jump.air > 0, JSON.stringify(r.jump));
    ok('בתוך הפתח — נופלים למים, והחילוץ מחזיר לכביש', r.fall.fell && !r.fall.landed && r.rescue.rescued >= 0 && Math.hypot(r.rescue.p.x - TB.x, r.rescue.p.z - TB.zc) < 600, JSON.stringify({ f: r.fall, r: r.rescue }));
  }

  if (ONLY.includes('mission')) {
    const r = await page.evaluate((TB) => {
      const T = window.__TC3D, P = T.api('player'), b = window.B(), M = T.api('missions'), Po = T.api('police'), U = T.api('ui'), out = {};
      P.teleport(2000, 1200, 0); T.stepOnly(30); out.free = b.blockedBy();
      Po.setWanted(2, 'test'); T.stepOnly(5); out.wanted = Po.wanted(); out.chase = b.blockedBy(); Po.setWanted(0); T.stepOnly(5); out.after = b.blockedBy();
      // m16: היעד במכולות הנמל
      try { out.started = M.start('m16', { force: true }); } catch (e) { out.err = e.message; }
      for (let i = 0; i < 20; i++) T.stepOnly(30);
      const a = M.active(); out.active = a && a.id; P.teleport(TB.x - 5, TB.stopN - 90, 0); T.stepOnly(30); out.near = b.blockedBy();
      // אונייה מבקשת בזמן המשימה — הגשר נשאר סגור והאונייה ממתינה
      b.resetGap(); let opened = 0, waits = 0; for (let i = 0; i < 300; i++) { T.stepOnly(180); const q = b.info(); if (q.state !== 'closed') opened++; if (q.req && q.why) waits++; if (waits > 12) break; }
      out.opened = opened; out.waits = waits; out.req = b.info().req; out.why = b.info().why;
      out.story = b.request('story'); T.stepOnly(90); out.storyState = b.info().state;
      window.until('closed', 200);
      try { M.abort(); } catch { /* */ } T.stepOnly(120);
      // קפיצה במרדף: 'jump' — הכנפיים מחכות ב-20°, השחקן עף מעל, והניידות נשארות מאחורי המחסום
      {
        const V = T.api('vehicles'), id = V.spawn('sport', { x: TB.x - 2.7, z: TB.z0 + 40, heading: Math.PI }, {}), vid = id && id.id ? id.id : id;
        T.api('traffic').setDensity(0); T.api('traffic').clearArea(TB.x, TB.zc, 400);
        window.board(vid);
        V.teleport(vid, { x: TB.x - 2.7, z: TB.hingeN - 210, heading: Math.PI }); T.stepOnly(30); Po.setWanted(3, 'test'); T.stepOnly(20);
        const j = { ok: b.request('jump', { ang: 0.35 }), mode: P.mode(), pz: P.position().z, ang: 0, police: 0, path: [] };
        // המסלול של הקפיצה עצמה פנוי (ניידת או רכב שעומדים לפניו הם מפגש אקראי); מאחור ומהצדדים — הכול נשאר
        const clear = () => { const g = V.get(vid); for (const v of V.list()) if (v.id !== vid && Math.abs(v.x - TB.x) < 12 && v.z > g.z + 6 && v.z < TB.stopS + 60) V.despawn(v.id); };
        clear(); T.input.hold('up'); // נוסעים מיד: מי שעומד עם 3 כוכבים נעצר
        for (let i = 0; i < 260; i++) { if (i % 5 === 0 && !j.over) clear(); T.stepOnly(6); const g = V.get(vid); if (i % 8 === 0 && j.path.length < 24) j.path.push([+g.x.toFixed(0), +g.y.toFixed(0), +g.z.toFixed(0), +b.info().angle.toFixed(2)]); if (g.z > TB.hingeN - 1 && g.z < TB.hingeS + 1) j.ang = Math.max(j.ang, b.info().angle); if (g.z > TB.hingeS + 25) { j.over = true; T.input.release('up'); } if (g.y < 2) { j.fell = true; break; }
          for (const v of V.list()) if (/police/.test(v.type) && Math.abs(v.x - TB.x) < 12 && v.z > TB.hingeN + 3 && v.z < TB.hingeS - 3) j.police++; if (j.over && g.z > TB.stopS + 5 && i > 200) break; }
        T.input.clear(); j.state = b.info().state; j.after = b.info().angle; j.cops = V.list().filter((v) => /police/.test(v.type)).map((v) => [+v.x.toFixed(0), +v.y.toFixed(0), +v.z.toFixed(0)]);
        out.jump = j; Po.setWanted(0); T.api('traffic').setDensity(1);
      }
      try { M.abort(); } catch { /* */ }
      const w = window.until('closed', 200); out.end = w.t; out.freed = b.blockedBy();
      return out;
    }, TB);
    ok('בלי משימה ובלי מרדף — מותר לפתוח', r.free === '', r.free);
    ok('בזמן מרדף — לא נפתח; אחריו — שוב מותר', r.wanted > 0 && r.chase === 'pursuit' && r.after === '', JSON.stringify([r.wanted, r.chase, r.after]));
    ok('משימה פעילה ליד הנמל (m16) — לא נפתח', r.active === 'm16' && /^mission/.test(r.near), JSON.stringify([r.active, r.near, r.err]));
    ok('אונייה שמבקשת בזמן המשימה ממתינה, והגשר נשאר סגור', r.opened === 0 && r.waits > 0, JSON.stringify({ waits: r.waits, req: r.req, why: r.why }));
    ok('קפיצה במרדף (request jump): השחקן עף מעל, הכנפיים ממשיכות לעלות, ואף ניידת לא על הפתח', r.jump.ok && r.jump.over && !r.jump.fell && r.jump.police === 0 && r.jump.after > 0.5, JSON.stringify(r.jump));
    ok('משימה שבנויה על זה (request story) — פותחת', r.story === true && r.storyState === 'bell' || r.storyState === 'gates-down', r.storyState);
  }

  if (ONLY.includes('cable')) {
    const r = await page.evaluate(async () => { const T = window.__TC3D, c = T.api('city').bigbridges().cable; if (!c) return null; const i = c.info(); T.api('player').teleport(i.pylon.x - 30, i.pylon.z + 40, 0); for (let k = 0; k < 40 && !c.info().near; k++) { T.stepOnly(10); await new Promise((q) => setTimeout(q, 60)); } return { far: i, near: c.info() }; });
    ok('גשר המיתרים: עמוד ≥ 80 מ\' וכמה עשרות מיתרים, והפירוט נטען כשמתקרבים', r && r.far.pylon.top >= 80 && r.far.stays >= 40 && r.near.near === true, JSON.stringify(r && { ...r.near, walk: undefined }));
  }

  ok('בלי שגיאות בקונסול', errs.length === 0, errs.slice(0, 4).join(' | '));
  await browser.close(); server.close && server.close();
}
console.log(`\n${n - fails}/${n}`);
process.exit(fails ? 1 : 0);

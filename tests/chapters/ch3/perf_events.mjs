#!/usr/bin/env node
// שימוש: TC3D_DIST=/tmp/ch3/save/dist_nomin node tests/chapters/ch3/perf_events.mjs [--min=100] [--prof=60] [--rq=low] [--tod=12] [--only=chase,jump] [--chase=900]
// (בנייה בלי כיווץ: npx vite build --minify false --outDir /tmp/ch3/save/dist_nomin — כמו tests/perf/r6-flow/spike.mjs)
//
// ביצועים באירועים האמיתיים של פרק 3: לכל אירוע — חלון פריימים בקצב 45 לשנייה (‎60/45 צעדים לפריים, כמו spike.mjs),
// Profiler של CDP סביב כל פריים, ולכל אירוע: הפריים הכבד ביותר — CPU של המשחק בלי הציור (u של כולם + f של כולם חוץ מ-render),
// הזמן הכולל של המערכות (כולל הכנת הציור), וזמן הקיר של הפריים (T.step) — ומי גרם לו (מערכות, ופונקציות כשמעל --prof).
// האירועים (קיצורי __TC3D רק כדי להגיע למקום; ההתחלה/המענה — G במקלדת, הקפיצה — W+Shift במקלדת):
//   m11 התחלה+שיחה נכנסת+קפיצת שעון · m11 החלפת שלב (הגעה לארכיון) · m11 סיום (מסך הצלחה) · m12 התחלה (הודעה) ·
//   m12.s5 נחום מופיע · m13 הופעת האפור+תחילת המרדף+שיחה · m13 המרדף בעיר העתיקה (נהיגה במקלדת אחרי האפור) ·
//   m13 שיחה נכנסת (אלון) · m14 שיחה נכנסת · m14 קפיצה · m14 נחיתה+רדיו · m15 שבתאי+יוני בסצנה · m15 סיום+רדיו.
// יציאה ≠0 אם פריים כלשהו מעל --min (ברירת מחדל 100 מ"ש) — באירוע; את הקפיצות כדאי לאמת בריצה חוזרת (4 דפדפנים על 4 מעבדים).
import path from 'node:path';
import fs from 'node:fs';
import { launch, open, skipTo, carAt, roadPath, checker, OUT, DIST } from './save_lib.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const MIN = +arg('min', 100), PROF = +arg('prof', 60), RQ = arg('rq', 'low'), TOD = arg('tod', '12');
const ONLY = arg('only', '').split(',').filter(Boolean);
const CHASE = +arg('chase', 900);
const TAG = arg('tag', 'p1');
const C = checker();

// קובץ המקור של כל שורה בבנייה בלי כיווץ (כמו spike.mjs)
const marks = new Map();
for (const f of fs.readdirSync(path.join(DIST, 'assets')).filter((x) => x.endsWith('.js'))) {
  const m = []; fs.readFileSync(path.join(DIST, 'assets', f), 'utf8').split('\n').forEach((l, i) => { const r = /^\/\/ (src\/\S+)/.exec(l); if (r) m.push([i + 1, r[1]]); }); marks.set(f, m);
}
const srcOf = (url, line) => { const f = (url || '').split('/').pop(); const m = marks.get(f); if (!m || !m.length) return f || '(native)'; let s = f; for (const [i, p] of m) { if (i <= line) s = p; else break; } return s.replace(/^src\/systems\//, ''); };

const browser = await launch();
const g = await open(browser, `?test&keys&nosave&rq=${RQ}&tod=${TOD}`, { w: 320, h: 180 });
const page = g.page;
console.log(`עלה ב-${(g.loadMs / 1000).toFixed(0)} שנ' · rq=${RQ}`);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const ev = (fn, a) => page.evaluate(fn, a);
const fast = (n) => ev((n) => { const T = window.__TC3D; for (let i = 0; i < n; i += 30) T.step(Math.min(30, n - i)); }, n);
await ev(() => { window.__TC3D.timing(true); window.__seq = (window.__TC3D.events(1)[0] || { seq: 0 }).seq; });

const results = []; // {label, frames, max:{cpu,tot,wall,k,top,evs,fns}, p50, p95, p99}
let acc = 0;
// n פריימים; keysFn(r) — אחרי כל פריים (מקלדת); until(r) — עצירה
async function frames(label, n, { keysFn, until, collect = true } = {}) {
  const rec = { label, n: 0, cpus: [], tots: [], walls: [], max: null, maxWall: null, evs: new Set() };
  for (let f = 0; f < n; f++) {
    acc += 60 / 45; const k = Math.floor(acc); acc -= k;
    await cdp.send('Profiler.start');
    const r = await ev((k) => {
      const T = window.__TC3D; T.takeTiming();
      const w0 = performance.now(); T.step(k); const wall = performance.now() - w0;
      const tm = T.takeTiming(); let cpu = 0, tot = 0;
      for (const s in tm) { cpu += tm[s].u + (s === 'render' ? 0 : tm[s].f); tot += tm[s].u + tm[s].f; }
      const top = Object.entries(tm).map(([s, v]) => [s, +(v.u + v.f).toFixed(1), +v.u.toFixed(1), +v.f.toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const evs = T.events(300).filter((e) => e.seq > window.__seq);
      window.__seq = evs.length ? evs[evs.length - 1].seq : window.__seq;
      const M = T.api('missions'), a = M.active(), P = T.api('player'), V = T.api('vehicles'), vid = P.vehicle(), v = vid && V.get(vid);
      return { k, cpu, tot, wall, top, evs: evs.filter((e) => !/^(clock:|traffic:signal|vehicle:collision|audio:engine)/.test(e.type)).map((e) => e.type + (e.payload && (e.payload.lineId || e.payload.stepId || e.payload.id) ? ':' + (e.payload.lineId || e.payload.stepId || e.payload.id) : '')), a: a && { id: a.id, step: a.stepId, type: a.type, target: a.target }, p: v ? { x: v.x, z: v.z, h: v.heading, spd: v.speed, kmh: v.kmh } : null, npcs: (T.api('npc').list && T.api('npc').list()) || [] };
    }, k);
    const { profile } = await cdp.send('Profiler.stop');
    if (collect) {
      rec.n++; rec.cpus.push(r.cpu); rec.tots.push(r.tot); rec.walls.push(r.wall);
      for (const e of r.evs) rec.evs.add(e);
      const big = Math.max(r.cpu, r.wall) >= PROF;
      let fns = null;
      if (big) {
        const cnt = new Map(); for (const sid of profile.samples) cnt.set(sid, (cnt.get(sid) || 0) + 1);
        const agg = new Map(); let totS = 0;
        for (const nd of profile.nodes) {
          const c = cnt.get(nd.id) || 0; if (!c || /^\((idle|program)\)$/.test(nd.callFrame.functionName)) continue;
          totS += c;
          const key = `${nd.callFrame.functionName || '(anon)'} @ ${srcOf(nd.callFrame.url, nd.callFrame.lineNumber + 1)}`;
          agg.set(key, (agg.get(key) || 0) + c);
        }
        fns = [...agg].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([kk, v]) => `${(100 * v / totS).toFixed(0)}% ${kk}`);
        console.log(`   [${label}] פריים ${f}: קיר ${r.wall.toFixed(0)} · CPU ${r.cpu.toFixed(0)} · מערכות ${r.tot.toFixed(0)} מ"ש (k=${r.k}) · ${r.top.map((x) => x[0] + ' ' + x[1]).join(', ')} · ${r.evs.join(' ')}`);
        for (const x of fns.slice(0, 6)) console.log('        ' + x);
      }
      if (!rec.max || r.cpu > rec.max.cpu) rec.max = { ...r, f, fns };
      if (!rec.maxWall || r.wall > rec.maxWall.wall) rec.maxWall = { ...r, f, fns };
    }
    if (keysFn) await keysFn(r, f);
    if (until && until(r)) break;
  }
  if (collect) {
    const pc = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
    rec.p = { cpu50: pc(rec.cpus, 0.5), cpu95: pc(rec.cpus, 0.95), cpu99: pc(rec.cpus, 0.99), wall50: pc(rec.walls, 0.5), wall95: pc(rec.walls, 0.95), wall99: pc(rec.walls, 0.99) };
    results.push(rec);
    const m = rec.max, mw = rec.maxWall;
    console.log(`◆ ${label}: ${rec.n} פריימים · CPU מרבי ${m.cpu.toFixed(1)} מ"ש (פריים ${m.f}, ${m.top.map((x) => x[0] + ' ' + x[1]).join(', ')}) · קיר מרבי ${mw.wall.toFixed(1)} מ"ש (פריים ${mw.f}) · p50/p95/p99 CPU ${rec.p.cpu50.toFixed(1)}/${rec.p.cpu95.toFixed(1)}/${rec.p.cpu99.toFixed(1)} · קיר ${rec.p.wall50.toFixed(0)}/${rec.p.wall95.toFixed(0)}/${rec.p.wall99.toFixed(0)}`);
    console.log(`   אירועים: ${[...rec.evs].slice(0, 14).join(' ')}`);
  }
  return rec;
}
const want = (k) => !ONLY.length || ONLY.includes(k);
const key = async (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code));
const tapKey = async (code) => { await page.keyboard.down(code); await page.keyboard.up(code); };
const carTo = (x, z, h) => ev(([x, z, h]) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const vid = P.vehicle(); V.teleport(vid, { x, z, heading: h }); }, [x, z, h]);
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const active = () => ev(() => window.__TC3D.api('missions').active());
const waitAvail = async (id) => { for (let i = 0; i < 200; i++) { const av = await ev((id) => window.__TC3D.api('missions').available().find((a) => a.id === id), id); if (av) return av; await fast(60); } return null; };
// נהיגה במקלדת לאורך מסלול (בתוך frames)
function pursuit(getGoal, { speed = 18 } = {}) {
  let pts = null, i = 1, last = -99;
  const held = {};
  const set = async (c, v) => { if (!!held[c] !== v) { held[c] = v; await key(c, v); } };
  const fn = async (r, f) => {
    if (!r.p) return;
    if (!pts || f - last > 40) { const gl = await getGoal(r); if (gl) { pts = roadPath({ x: r.p.x, z: r.p.z }, gl); i = 1; last = f; } }
    if (!pts) return;
    while (i < pts.length - 1 && Math.hypot(pts[i][0] - r.p.x, pts[i][1] - r.p.z) < 9 + Math.abs(r.p.spd) * 0.5) i++;
    const [tx, tz] = pts[i];
    const err = wrap(Math.atan2(tx - r.p.x, -(tz - r.p.z)) - r.p.h);
    const v = Math.abs(err) > 0.6 ? speed * 0.5 : speed;
    await set('KeyW', r.p.spd < v); await set('KeyS', r.p.spd > v + 4);
    await set('KeyA', err < -0.06); await set('KeyD', err > 0.06);
  };
  fn.off = async () => { for (const c in held) await set(c, false); };
  return fn;
}

try {
  // ---------- m11 ----------
  await skipTo(page, 'm11');
  await carAt(page, 3452, 552, 0);
  await ev(() => window.__TC3D.setTime(16)); // m11: start.time "morning" — מאחר הצהריים: השעון קופץ
  await waitAvail('m11');
  await fast(60);
  if (want('m11')) {
    await tapKey('KeyG');
    await frames('m11 התחלה (G) + שיחה נכנסת + שעון לבוקר', 150);
    // הגעה לארכיון → שלב s2 (סצנה)
    const tg = (await active()).target;
    const n0 = roadPath({ x: tg.x - 80, z: tg.z }, tg); const q = n0[Math.max(0, n0.length - 4)];
    await carTo(q[0], q[1], Math.atan2(tg.x - q[0], -(tg.z - q[1])));
    await fast(10);
    await key('KeyW', true);
    await frames('m11 החלפת שלב (הגעה לארכיון → ריבי מספרת)', 220, { until: (r) => r.a && r.a.step === 'm11.s2' && r.evs.length === 0 && false });
    await key('KeyW', false);
    // השיחה: E מדלג על שורה — עד הסיום
    for (let i = 0; i < 12 && (await active()); i++) { await tapKey('KeyE'); await fast(20); }
    if (await active()) await ev(() => window.__TC3D.api('missions').trigger('skip'));
    await frames('m11 סיום — מסך הצלחה + הודעה', 120);
  } else { await ev(() => { const M = window.__TC3D.api('missions'); M.start('m11', { force: true }); window.__TC3D.step(3); M.complete(); }); }
  // ---------- m12 ----------
  await waitAvail('m12');
  if (want('m12')) {
    await tapKey('KeyG');
    await frames('m12 התחלה (הודעה)', 90);
    // s4 → s5: נחום מופיע במרינה
    await ev(() => { const M = window.__TC3D.api('missions'); M.start('m12', { force: true, from: 3 }); window.__TC3D.step(3); });
    const tg = (await active()).target;
    const pts = roadPath({ x: tg.x + 200, z: tg.z + 200 }, tg); const q = pts[Math.max(0, pts.length - 5)];
    await carTo(q[0], q[1], Math.atan2(tg.x - q[0], -(tg.z - q[1])));
    await fast(30);
    await key('KeyW', true);
    await frames('m12.s5 נחום מופיע בסצנה (מרינה)', 260);
    await key('KeyW', false);
  }
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start('m12', { force: true }); window.__TC3D.step(3); M.complete(); } });
  await frames('m12 סיום — מסך הצלחה', 90);
  // ---------- m13 ----------
  const av13 = await waitAvail('m13');
  {
    const n = roadPath({ x: av13.x + 40, z: av13.z }, { x: av13.x, z: av13.z });
    const q = n[Math.max(0, n.length - 2)];
    await carTo(q[0], q[1], 0);
    await fast(60);
  }
  if (want('m13') || want('chase')) {
    await ev(() => window.__TC3D.flowReset());
    await tapKey('KeyG');
    await frames('m13 התחלה: שיחה נכנסת (ריבי)', 60);
    if (!(await active())) throw new Error('m13 לא התחילה ב-G');
    await frames('m13 הופעת האפור + תחילת המרדף + שוקי בטלפון', 200, { until: (r) => false });
    const purs = pursuit(async () => ev(() => { const a = window.__TC3D.api('missions').active(); return a && a.target ? { x: a.target.x, z: a.target.z } : null; }), { speed: 20 });
    await frames('m13 המרדף בעיר העתיקה', CHASE, { keysFn: purs, until: (r) => !r.a || r.a.type !== 'chase' });
    await purs.off();
    const a = await active();
    if (a && a.type === 'chase') await ev(() => window.__TC3D.api('missions').advance());
    await frames('m13 החלפת שלב — הרכב הנטוש (סצנה)', 120);
    await ev(() => { const M = window.__TC3D.api('missions'); const a = M.active(); if (a && a.stepId === 'm13.s2') M.advance(); });
    await frames('m13 שיחה נכנסת — רס"ר אלון', 120);
  }
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start('m13', { force: true }); window.__TC3D.step(3); M.complete(); } });
  await frames('m13 סיום — מסך הצלחה', 90);
  // ---------- m14 ----------
  await waitAvail('m14');
  if (want('m14') || want('jump')) {
    await tapKey('KeyG');
    await frames('m14 שיחה נכנסת — שבתאי (פתיח)', 150);
    const a0 = await active();
    if (a0 && a0.stepId === 'm14.s1') await ev(() => window.__TC3D.api('missions').advance());
    await fast(5);
    const tg = (await active()).target; // הרמפה, עם heading
    const fx = Math.sin(tg.heading), fz = -Math.cos(tg.heading);
    await carTo(tg.x - fx * 260, tg.z - fz * 260, tg.heading);
    await fast(30);
    await key('KeyW', true); await key('ShiftLeft', true);
    let air = false, landed = false;
    const steer = async (r) => { if (!r.p) return; const err = wrap(tg.heading - r.p.h); const lat = (r.p.x - tg.x) * Math.cos(tg.heading) + (r.p.z - tg.z) * Math.sin(tg.heading); const e2 = err - lat * 0.02; await key('KeyA', e2 < -0.02); await key('KeyD', e2 > 0.02); };
    // אין רמפה פיזית (city.ramps חסר) — הקפיצה "מדומה": השלב נגמר כשעוברים על הרמפה ב-120+; עם רמפה — airborne/landed
    const jumped = (r) => r.evs.some((e) => e.startsWith('vehicle:airborne')) || (r.a && r.a.step !== 'm14.s2');
    await frames('m14 תנופה לרמפה', 600, { keysFn: steer, until: (r) => { if (jumped(r)) air = true; return air; } });
    await key('KeyA', false); await key('KeyD', false);
    await frames('m14 קפיצה (באוויר / מדומה) — עד הנחיתה', 160, { until: (r) => { if (r.evs.some((e) => e.startsWith('vehicle:landed')) || (r.a && r.a.step === 'm14.s3')) landed = true; return landed; } });
    await key('KeyW', false); await key('ShiftLeft', false);
    await frames('m14 נחיתה + רדיו (מרדכי) + שלב הבא', 150);
    console.log(`   הקפיצה: באוויר ${air} · נחת ${landed} · שלב עכשיו ${((await active()) || {}).stepId}`);
  }
  await ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.complete(); else { M.start('m14', { force: true }); window.__TC3D.step(3); M.complete(); } });
  await frames('m14 סיום — מסך הצלחה + הודעה', 90);
  // ---------- m15 ----------
  await waitAvail('m15');
  if (want('m15')) {
    await tapKey('KeyG');
    await frames('m15 התחלה — שיחה נכנסת (שבתאי)', 90);
    const tg = (await active()).target;
    const pts = roadPath({ x: tg.x + 150, z: tg.z + 150 }, tg); const q = pts[Math.max(0, pts.length - 5)];
    await carTo(q[0], q[1], Math.atan2(tg.x - q[0], -(tg.z - q[1])));
    await fast(30);
    await key('KeyW', true);
    await frames('m15.s2 שבתאי + יוני בסצנה (מוסך)', 300);
    await key('KeyW', false);
    for (let i = 0; i < 14 && (await active()); i++) { await tapKey('KeyE'); await fast(20); }
    if (await active()) { await ev(() => { const M = window.__TC3D.api('missions'); M.complete(); }); }
    await frames('m15 סיום — רדיו + מסך הצלחה', 150);
  }
} catch (e) {
  console.error(e);
  C.ok('בלי חריגה', false, e.message);
}

console.log('\n| אירוע | פריימים | CPU מרבי (מ"ש) | מי | קיר מרבי (מ"ש) | p50/p95/p99 קיר |');
for (const r of results) {
  const m = r.max, mw = r.maxWall;
  console.log(`| ${r.label} | ${r.n} | ${m.cpu.toFixed(1)} | ${m.top.slice(0, 2).map((x) => `${x[0]} ${x[1]} (u${x[2]}/f${x[3]})`).join(', ')} | ${mw.wall.toFixed(1)} | ${r.p.wall50.toFixed(0)}/${r.p.wall95.toFixed(0)}/${r.p.wall99.toFixed(0)} |`);
}
for (const r of results) C.ok(`${r.label}: אין פריים מעל ${MIN} מ"ש (CPU ${r.max.cpu.toFixed(0)}, קיר ${r.maxWall.wall.toFixed(0)})`, r.max.cpu <= MIN && r.maxWall.wall <= MIN);
const se = await ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
C.ok('אין שגיאות מערכת', !se.length, se.join(' | '));
C.ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, `perf_${TAG}.json`), JSON.stringify(results.map((r) => ({ label: r.label, n: r.n, p: r.p, max: { cpu: r.max.cpu, tot: r.max.tot, wall: r.max.wall, top: r.max.top, evs: r.max.evs, fns: r.max.fns }, maxWall: { cpu: r.maxWall.cpu, wall: r.maxWall.wall, top: r.maxWall.top, evs: r.maxWall.evs, fns: r.maxWall.fns } })), null, 1));
await browser.close();
process.exit(C.done());

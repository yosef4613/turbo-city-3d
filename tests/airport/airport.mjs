#!/usr/bin/env node
// בדיקת שדה התעופה החי: בונה (אלא אם ‎--no-build), מגיש את dist ופותח בדפדפן (Playwright).
// 1) מחזור מלא בצעדים דטרמיניסטיים (?test, ‏14 דקות משחק): נחיתה (גישה → יישור → בלימה → הסעה → שרוול → חונה)
//    והמראה (שרוול נסוג → דחיפה → הסעה → עלייה למסלול → תאוצה → רוטציה ב-Vr → טיפוס, גלגלים מתקפלים → עזב).
//    מהירות הרוטציה 50–82 מ'/שנ׳, זווית הטיפוס ≤ 15°, תנועה (המראה/נחיתה) כל ≤ 4 דקות, אין שני מטוסים על המסלול יחד.
// 2) traffic.transit().planes — מערך {id,x,y,z,vx,vy,vz,phase}; אירועי airport:bridge (התחברות והתנתקות).
// 3) תקציב הציור של השדה (קריאות ומשולשים, ליד הרחבה) ≤ 40 / 250 אלף; רחוק מהשדה — כמעט 0.
// 4) דטרמיניזם: שתי ריצות של 3 דקות — אותו מצב.
// שימוש: node tests/airport/airport.mjs [--no-build] [--fast]
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), FAST = argv.includes('--fast');
if (!argv.includes('--no-build')) {
  console.log('בונה…');
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
async function open(query) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  return { page, errors, state: await page.evaluate(() => document.body.dataset.state) };
}

try {
  // ---------- 1) מחזור מלא ----------
  {
    const { page, errors, state } = await open('?test&seed=3&tod=12');
    ok('עולה ב-?test', state === 'ready');
    const st0 = await page.evaluate(() => { const s = window.__TC3D.state(); return { st: s.systems, ap: s.traffic && s.traffic.transit && s.traffic.transit.airport, lm: s.city && s.city.landmarks }; });
    ok('traffic ו-city במצב ok', st0.st.traffic === 'ok' && st0.st.city === 'ok', JSON.stringify({ traffic: st0.st.traffic, city: st0.st.city }));
    ok('יש שדה תעופה חי: 6 מטוסים לפחות חונים בהתחלה, ועוד בגישה ובהסעה', st0.ap && st0.ap.planes.filter((p) => p.phase === 'parked').length >= 6 && st0.ap.planes.length <= 16, st0.ap ? String(st0.ap.planes.length) : 'אין');
    ok('city בנתה את מבני השדה', /airport/.test(st0.lm || ''), st0.lm);
    // העטיפה של כל מטוס שחונה בשער — החברה שהשלט מעליו מציג עכשיו ('airport:gate'); בחניות המטען — חברת מטען
    await page.evaluate(() => window.__TC3D.step(150));
    const match = await page.evaluate(() => {
      const T = window.__TC3D, g = T.api('render').scene().getObjectByName('airport-city');
      const L = g && g.userData.airport && g.userData.airport.layout;
      const ap = T.state().traffic.transit.airport;
      if (!L) return { ok: false, why: 'אין פריסה' };
      const bad = [], now = new Map(T.api('city').terminal().plan().gates.map((q) => [q.stand, q.now]));
      for (const p of ap.planes) {
        const s = L.stands.find((q) => q.id === p.stand); if (!s) continue;
        const air = p.livery.split(':')[0];
        if (s.gate && p.phase === 'parked' && (!now.get(p.stand) || now.get(p.stand).airline !== air)) bad.push([p.stand, now.get(p.stand), air]);
        if (s.cargo && !['crateway', 'boxline', 'swiftpak', 'pelicarga'].includes(air)) bad.push([p.stand, 'cargo', air]);
      }
      return { ok: bad.length === 0, bad, n: ap.planes.length };
    });
    ok('העטיפה של כל מטוס תואמת לחברה של השער שלו', match.ok, JSON.stringify(match));
    // המצלמה על הרחבה — כדי שהציור (LOD) יעבוד כמו אצל שחקן
    await page.evaluate(() => window.__TC3D.api('render').setCameraOverride({ x: 1900, y: 90, z: 3640, lx: 1900, ly: 0, lz: 3460, fov: 55 }));
    const MIN = FAST ? 11 : 16;
    const rec = await page.evaluate(async (min) => {
      const T = window.__TC3D;
      const seq = {}, maxV = {}, info = { rot: [], climbPitch: 0, runwayBoth: 0, gearUpAt: [], moves: [], arrays: [], bad: [] };
      let last = {};
      const N = min * 60;          // שניות
      for (let sec = 0; sec < N; sec += 2) {
        T.step(120);
        const s = T.state().traffic.transit.airport;
        let onRw = 0;
        for (const p of s.planes) {
          if (!seq[p.id]) seq[p.id] = { type: p.type, list: [] };
          const L = seq[p.id].list;
          if (L[L.length - 1] !== p.phase) {
            L.push(p.phase);
            if (p.phase === 'climb') info.rot.push({ id: p.id, type: p.type, v: p.v, x: p.x });
            if (p.phase === 'climb' || p.phase === 'rollout') info.moves.push({ t: sec, kind: p.phase === 'climb' ? 'takeoff' : 'landing' });
          }
          // r10-flights: אחד בלבד רץ, נוחת או מפנה; מי שעולה לקו — רק כשהאחר כבר 350 מ' לפניו
          if (['roll', 'rotate', 'rollout'].includes(p.phase)) onRw++;
          if (p.phase === 'lineup' && s.planes.some((q) => q !== p && ['roll', 'rotate', 'rollout', 'lineup', 'flare'].includes(q.phase) && Math.abs(q.x - p.x) < 350)) onRw += 2;
          if (p.phase === 'climb') info.climbPitch = Math.max(info.climbPitch, p.pitch);
          if (p.phase === 'climb' && p.gear === 0 && !info.gearUpAt.includes(p.id)) info.gearUpAt.push(p.id);
          maxV[p.id] = Math.max(maxV[p.id] || 0, p.v);
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) info.bad.push(p.id);
        }
        if (onRw > 1) info.runwayBoth++;
        if (sec % 30 === 0) {
          const arr = T.api('traffic').transit().planes;
          info.arrays.push(Array.isArray(arr) && arr.every((q) => typeof q.id === 'string' && ['x', 'y', 'z', 'vx', 'vy', 'vz'].every((k) => Number.isFinite(q[k])) && typeof q.phase === 'string'));
        }
        if (sec % 20 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      const s = T.state().traffic.transit.airport;
      return { seq, maxV, info, ev: s.bridges || [], end: { landings: s.landings, takeoffs: s.takeoffs, holds: s.holds } };
    }, MIN);
    const lists = Object.values(rec.seq).map((q) => q.list.join('>'));
    const ARR = ['approach', 'flare', 'rollout', 'taxi_in', 'docking', 'parked'];
    const DEP = ['undock', 'pushback', 'start', 'taxi_out', 'lineup', 'roll', 'rotate', 'climb'];
    const has = (want) => Object.values(rec.seq).some((q) => { let i = 0; for (const ph of q.list) if (ph === want[i]) i++; return i === want.length; });
    ok('נחיתה מלאה: גישה → יישור → בלימה → הסעה → שרוול → חונה', has(ARR), lists.filter((l) => l.startsWith('approach')).slice(0, 2).join(' | '));
    ok('המראה מלאה: שרוול נסוג → דחיפה → הנעה → הסעה → עלייה למסלול → תאוצה → רוטציה → טיפוס', has(DEP), lists.filter((l) => l.includes('undock')).slice(0, 2).join(' | '));
    ok('לפחות 2 נחיתות ו-2 המראות', rec.end.landings >= 2 && rec.end.takeoffs >= 2, JSON.stringify(rec.end));
    const rots = rec.info.rot;
    ok('רוטציה במהירות אמיתית (Vr 50–82 מ\'/שנ׳ = 180–295 קמ"ש) ובזמן על המסלול', rots.length > 0 && rots.every((r) => r.v >= (r.type === 'AC-PR-01' ? 28 : 50) && r.v <= 86 && r.x < 2700), JSON.stringify(rots.map((r) => [r.type, Math.round(r.v * 3.6) + 'קמ"ש', Math.round(r.x)])));
    ok('זווית טיפוס ≤ 15°, הגלגלים מתקפלים', rec.info.climbPitch <= 15.05 && rec.info.climbPitch >= 8 && rec.info.gearUpAt.length > 0, `${rec.info.climbPitch}° · ${rec.info.gearUpAt.length}`);
    const mv = rec.info.moves.map((m) => m.t);
    let gap = 0; for (let i = 1; i < mv.length; i++) gap = Math.max(gap, mv[i] - mv[i - 1]);
    ok('תנועה כל ≤ 2.5 דקות (ובלי שני מטוסים על המסלול יחד)', mv.length >= 10 && gap <= 150 && rec.info.runwayBoth === 0, `תנועות ${mv.length}, הפער הגדול ${gap} שנ׳, חפיפות ${rec.info.runwayBoth}`);
    ok('transit().planes — מערך {id,x,y,z,vx,vy,vz,phase}', rec.info.arrays.length > 0 && rec.info.arrays.every(Boolean));
    ok('אין NaN במיקומים', rec.info.bad.length === 0, rec.info.bad.join(','));
    const dockLive = rec.ev.filter((e) => e.dock && !e.instant).length, undock = rec.ev.filter((e) => !e.dock).length;
    ok('השרוולים: התחברות והתנתקות בזמן אמת (airport:bridge)', dockLive >= 1 && undock >= 1 && rec.ev.every((e) => e.door && Number.isFinite(e.door.y)), `dock ${dockLive}, undock ${undock}`);
    const br = await page.evaluate(() => { try { const g = window.__TC3D.api('render').scene().getObjectByName('airport-city'); return g && g.userData.airport ? g.userData.airport.bridges() : null; } catch { return null; } });
    ok('city: 8 שרוולים, חלקם מחוברים', Array.isArray(br) && br.length >= 8 && br.some((b) => b.state === 'docked'), JSON.stringify((br || []).slice(0, 3)));
    // הלוגואים מפוענחים ברקע (Worker, אחד בכל פעם) — נותנים להם זמן אמיתי (הלולאה של הבדיקה כמעט לא משחררת את הדפדפן)
    const sg = await page.evaluate(async () => {
      const T = window.__TC3D, get = () => { const g = T.api('render').scene().getObjectByName('airport-city'); return g && g.userData.airport && g.userData.airport.signs ? g.userData.airport.signs() : null; };
      for (let i = 0; i < 180; i++) { const c = get(); if (c && c.logos >= c.of) return c; T.step(1); await new Promise((r) => setTimeout(r, 500)); }
      return get();
    });
    ok('השלטים: כל הלוגואים של השדה נטענו (חברות, מטען, חנויות, מלון, מוניות)', sg && sg.logos === sg.of && sg.of >= 21, JSON.stringify(sg));
    ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    // ---------- 3) תקציב הציור ----------
    const budget = await page.evaluate(() => {
      const T = window.__TC3D, R = T.api('render');
      const sc = R.scene();
      const groups = [];
      sc.traverse((o) => { if (/^airport/.test(o.name || '')) groups.push(o); });
      const top = groups.filter((g) => !groups.some((h) => h !== g && isAnc(h, g)));
      function isAnc(a, b) { let p = b.parent; while (p) { if (p === a) return true; p = p.parent; } return false; }
      // רק הקבוצות של השדה גלויות — הציור שלהן לבד
      const measure = (cam) => {
        R.setCameraOverride(cam); T.step(1);
        const kids = sc.children.slice(), vis = kids.map((k) => k.visible);
        const keep = new Set(); for (const g of top) { let p = g; while (p) { keep.add(p); p = p.parent; } }
        const hidden = [];
        sc.traverse((o) => { if (keep.has(o) || top.some((g) => isAnc(g, o))) return; if (o.visible && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) { o.visible = false; hidden.push(o); } });
        T.render(); const a = R.stats();
        for (const o of hidden) o.visible = true;
        kids.forEach((k, i) => { k.visible = vis[i]; });
        return { calls: a.calls, tris: a.triangles, groups: top.map((g) => g.name), shown: top.filter((g) => g.visible).map((g) => g.name) };
      };
      // הבסיס (שמיים, אפקטים מסך מלא) — מהמבט הרחוק, שבו השדה מוסתר כולו (shown ריק); מחסירים אותו מהשאר
      const raw = {
        apron: measure({ x: 1900, y: 60, z: 3580, lx: 1900, ly: 0, lz: 3450, fov: 60 }),
        view: measure({ x: 2806, y: 7, z: 3652, lx: 2200, ly: 20, lz: 3600, fov: 60 }),
        far: (T.api('player').teleport(2000, 1200, 0), T.step(30), measure({ x: 2000, y: 30, z: 1200, lx: 2000, ly: 20, lz: 800, fov: 60 })),
      };
      const B = raw.far;
      const sub = (m) => ({ calls: m.calls - B.calls, tris: m.tris - B.tris, shown: m.shown });
      return { apron: sub(raw.apron), view: sub(raw.view), far: { hidden: B.shown.length === 0, base: B.calls, shown: B.shown } };
    });
    ok('תקציב ליד הרחבה: ≤ 40 קריאות, ≤ 250 אלף משולשים', budget.apron.calls <= 40 && budget.apron.tris <= 250000, JSON.stringify(budget.apron));
    ok('תקציב מהתצפית: ≤ 40 קריאות, ≤ 250 אלף משולשים', budget.view.calls <= 40 && budget.view.tris <= 250000, JSON.stringify(budget.view));
    ok('רחוק מהשדה (השחקן 2.4 ק"מ צפונה, מבט הפוך): השדה כולו מוסתר (0 קריאות)', budget.far.hidden, JSON.stringify(budget.far));
    await page.close();
  }
  // ---------- 4) דטרמיניזם ----------
  {
    const runs = [];
    for (let k = 0; k < 2; k++) {
      const { page } = await open('?test&seed=5&tod=10');
      runs.push(await page.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 180; i++) T.step(60); return JSON.stringify(T.state().traffic.transit.airport); }));
      await page.close();
    }
    ok('דטרמיניזם: שתי ריצות של 3 דקות זהות', runs[0] === runs[1], runs[0] === runs[1] ? '' : runs[0].slice(0, 200) + ' ≠ ' + runs[1].slice(0, 200));
  }
} catch (e) {
  ok('הבדיקה רצה עד הסוף', false, e.message);
}
await browser.close();
await server.close();
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);

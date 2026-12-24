#!/usr/bin/env node
// (r6-bikes) אופניים — במשחק האמיתי ובמקשים אמיתיים (keyboard):
//   · 10 מתקנים באזורים שונים: ההנחיה "E — לרכוב על האופניים", E מעלה, הזוג נעלם מהמתקן באותו צעד, נוסעים, E יורד והאופניים נשארים
//   · רכיבה 100 מ', מהירות (ועם Shift), פנייה ונטייה, דוושות, עלייה למדרכה, ירידה תלולה, שמירה וטעינה, מים, קנייה בסוכנות
// שימוש: node tests/vehicles/bicycle.mjs [--no-build] [--shots dir]
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { palmXZ, palmHeading } from '../../src/shared/palm.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
let fail = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + '?test&keys&nosave&nomenu&seed=3&tod=12&weather=clear');
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });

  const step = (k) => page.evaluate((k) => { window.__TC3D.step(k); }, k);
  const tap = async (code) => { await page.keyboard.down(code); await step(2); await page.keyboard.up(code); await step(2); };
  const info = () => page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    const vid = P.vehicle(), v = vid ? V.get(vid) : null, p = P.position(), last = P.lastVehicle(), l = last ? V.get(last) : null;
    const el = document.querySelector('.actprompt');
    return {
      mode: P.mode(), vid, type: v ? v.type : null, kmh: v ? v.kmh : 0, x: p.x, y: p.y, z: p.z, h: p.heading,
      prompt: el && el.classList.contains('on') ? el.textContent : null,
      ped: vid ? V.pedals(vid) : null, last: l ? { id: last, type: l.type, x: l.x, z: l.z, kmh: l.kmh } : null,
    };
  });
  const hint = (s) => !!s.prompt && s.prompt.includes('לרכוב על האופניים');
  // עומדים ליד (x, z): ברגל, בלי רכב
  const standAt = (x, z, h = 0) => page.evaluate(({ x, z, h }) => {
    const T = window.__TC3D, P = T.api('player');
    if (P.mode() === 'drive') { P.exit(true); T.step(5); }
    P.teleport(x, z, h);
    T.step(40);
  }, { x, z, h });

  await standAt(2000, 1500);
  // ---------- 10 מתקנים ----------
  const sample = await page.evaluate(() => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world');
    const by = {};
    for (const r of C.bikeRacks()) { const d = W.district(r.x, r.z); (by[d ? d.id : '?'] = by[d ? d.id : '?'] || []).push(r); }
    const want = { marina: 3, palm_island: 3, downtown: 2, suburbs: 1, sports: 1 };
    const out = [];
    for (const [d, k] of Object.entries(want)) { const l = by[d] || []; for (let i = 0; i < k && i < l.length; i++) out.push({ d, ...l[Math.floor(((i + 0.5) * l.length) / k)] }); }
    return { total: C.bikeRacks().length, out };
  });
  console.log(`מתקנים בעולם: ${sample.total}; במדגם: ${sample.out.length}`);
  let good = 0;
  for (const r of sample.out) {
    // נקודת עמידה: 1.1 מ' מהאופניים, בצד הכביש
    const spot = await page.evaluate((r) => {
      const W = window.__TC3D.api('world');
      const c = [[r.x + Math.cos(r.heading) * 1.1, r.z + Math.sin(r.heading) * 1.1], [r.x - Math.cos(r.heading) * 1.1, r.z - Math.sin(r.heading) * 1.1]];
      const d = c.map(([x, z]) => { const q = W.nearestRoad(x, z, 60); return q ? Math.hypot(q.x - x, q.z - z) : 1e9; });
      return d[0] <= d[1] ? c[0] : c[1];
    }, r);
    await standAt(spot[0], spot[1]);
    const a = await info();
    await tap('KeyE');
    const b = await info();
    const full = await page.evaluate((i) => window.__TC3D.api('city').bikeRacks()[i].full, r.i);
    const atRack = Math.hypot(b.x - r.x, b.z - r.z);
    await page.keyboard.down('KeyW'); await step(150); await page.keyboard.up('KeyW');
    const c = await info();
    const went = Math.hypot(c.x - b.x, c.z - b.z);
    await page.keyboard.down('KeyS');
    for (let k = 0; k < 40 && Math.abs((await info()).kmh) > 2; k++) await step(6);
    await page.keyboard.up('KeyS'); await step(30);
    await tap('KeyE'); await step(20);
    const d = await info();
    await step(120);
    const e = await info();
    const stays = !!d.last && !!e.last && e.last.type === 'bicycle' && Math.hypot(e.last.x - d.last.x, e.last.z - d.last.z) < 0.5;
    const pass = hint(a) && b.mode === 'drive' && b.type === 'bicycle' && !full && atRack < 0.4 && went > 4 && d.mode === 'foot' && stays && hint(e);
    if (pass) good++;
    console.log(`  ${pass ? '✓' : '✗'} ${r.d} (${Math.round(r.x)}, ${Math.round(r.z)}): הנחיה ${hint(a)}, ${b.type}, מתקן ריק ${!full}, ${atRack.toFixed(2)} מ', נסע ${went.toFixed(1)} מ', ירד ${d.mode}, נשארו ${stays}, הנחיה שוב ${hint(e)}`);
    await page.evaluate(() => { const T = window.__TC3D, V = T.api('vehicles'), l = T.api('player').lastVehicle(); if (l) V.despawn(l); });
  }
  ok('10 מתקנים: לקיחה, רכיבה, ירידה', good === sample.out.length && sample.out.length === 10, `${good} מתוך ${sample.out.length}`);

  // ---------- רכיבה ארוכה על הגזע של אי הדקל (כביש ישר) ----------
  const mount = (x, z, h) => page.evaluate(({ x, z, h }) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    if (P.mode() === 'drive') { P.exit(true); T.step(5); }
    P.teleport(x + 3, z, h); T.step(40);
    for (const v of V.list()) if (v.driver !== 'player' && Math.hypot(v.x - x, v.z - z) < 25) V.despawn(v.id);
    const vid = V.spawn('bicycle', { x, z, heading: h }, { driver: 'none' });
    P.enter(vid); T.step(20);
    return vid;
  }, { x, z, h });
  // נתיב ימין של שדרת הדקל (כ-6 מ' מהציר), מצפון לדרום
  const trunkH = palmHeading(1, 0), [px, pz] = palmXZ(-230, 0);
  const palm = { x: px + Math.cos(trunkH) * 5.5, z: pz + Math.sin(trunkH) * 5.5 };
  await mount(palm.x, palm.z, trunkH);
  const s0 = await info();
  const line = { x: s0.x, z: s0.z };
  let dist = 0, prev = s0, top = 0, t = 0, maxOff = 0;
  const angles = [];
  await page.keyboard.down('KeyW');
  while (dist < 110 && t < 300) {
    await step(10); t++;
    const s = await info();
    dist += Math.hypot(s.x - prev.x, s.z - prev.z); prev = s; top = Math.max(top, s.kmh);
    if (s.ped) angles.push(s.ped.a);
    // שומרים על הקו במקשי A/D
    const off = (s.x - line.x) * Math.cos(trunkH) + (s.z - line.z) * Math.sin(trunkH); // חיובי — ימינה מהקו
    let dh = Math.atan2(Math.sin(trunkH - s.h), Math.cos(trunkH - s.h)) - Math.max(-0.2, Math.min(0.2, off * 0.08));
    maxOff = Math.max(maxOff, Math.abs(off));
    if (dh > 0.03) { await page.keyboard.down('KeyD'); await step(2); await page.keyboard.up('KeyD'); }
    else if (dh < -0.03) { await page.keyboard.down('KeyA'); await step(2); await page.keyboard.up('KeyA'); }
  }
  ok('רכיבה 100 מ\'', dist >= 100 && maxOff < 4, `${dist.toFixed(0)} מ', סטייה ${maxOff.toFixed(1)} מ'`);
  ok('מהירות כ-22 קמ"ש', top > 19.5 && top < 24.5, `${top.toFixed(1)}`);
  const turned = angles.reduce((a, q, i) => (i ? a + Math.abs(q - angles[i - 1]) : 0), 0);
  ok('הדוושות מסתובבות', turned > 20, `${turned.toFixed(0)} רדיאנים`);
  await page.keyboard.down('ShiftLeft'); await step(240);
  const fast = await info();
  await page.keyboard.up('ShiftLeft');
  ok('Shift — מהר יותר', fast.kmh > 26 && fast.kmh < 36, `${fast.kmh.toFixed(1)}`);
  // גלגול בלי דיווש: הדוושות נחות
  await page.keyboard.up('KeyW'); await step(60);
  const c0 = (await info()).ped; await step(30); const c1 = await info();
  ok('בלי גז — הדוושות נחות', !!c0 && Math.abs(c1.ped.a - c0.a) < 0.05 && c1.kmh > 3, `${c1.kmh.toFixed(1)} קמ"ש`);
  // פנייה ונטייה
  const lean = () => page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), o = V.object3d(T.api('player').vehicle());
    o.updateMatrixWorld(); const e = o.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; return (e[4] * e[0] + e[6] * e[2]) / l;
  });
  await page.keyboard.down('KeyW'); await step(150);
  const h0 = (await info()).h;
  await page.keyboard.down('KeyA'); await step(45);
  const ln = await lean(), h1 = (await info()).h;
  await page.keyboard.up('KeyA'); await page.keyboard.up('KeyW');
  const dh = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
  ok('פנייה שמאלה ונטייה אליה', dh < -0.25 && ln < -0.03, `פנה ${((dh * 180) / Math.PI).toFixed(0)}°, נטייה ${ln.toFixed(2)}`);
  // עמידה — רגל על הקרקע
  await page.keyboard.down('KeyS');
  for (let k = 0; k < 40 && Math.abs((await info()).kmh) > 1; k++) await step(6);
  await page.keyboard.up('KeyS'); await step(60);
  const st = await info();
  ok('בעמידה — רגל על הקרקע', st.ped && st.ped.foot > 0.95 && Math.abs(st.kmh) < 1, st.ped ? `${st.ped.foot.toFixed(2)}` : '');

  // ---------- מדרכה ----------
  let curbGood = 0, curbN = 0;
  const curbInfo = [];
  for (const r of sample.out.filter((q) => q.d !== 'palm_island')) {
    if (curbN >= 5) break;
    // מתחילים בכביש, מול המתקן (במקום שאין בדרך רכב חונה), ונוסעים אל המדרכה
    const from = await page.evaluate((r) => {
      const T = window.__TC3D, W = T.api('world'), C = T.api('city'), q = W.nearestRoad(r.x, r.z, 60);
      const d = Math.hypot(r.x - q.x, r.z - q.z), ux = (r.x - q.x) / d, uz = (r.z - q.z) / d;
      for (const s of [3, -3, 6, -6, 9, -9]) {
        const x = q.x + ux * 1.5 + uz * s, z = q.z + uz * 1.5 - ux * s;
        const blocked = C.parkedSlots().some((p) => { const t = Math.max(0, Math.min(d, (p.x - x) * ux + (p.z - z) * uz)); return Math.hypot(p.x - x - ux * t, p.z - z - uz * t) < 3; });
        if (!blocked) return { x, z, h: Math.atan2(ux, -uz), ux, uz, d, qx: q.x, qz: q.z };
      }
      return null;
    }, r);
    if (!from || !(from.d > 5)) continue;
    curbN++;
    await mount(from.x, from.z, from.h);
    const a = await info();
    let b = a, across = 0;
    await page.keyboard.down('KeyW');
    for (let k = 0; k < 30 && across < from.d - 2.6; k++) { await step(8); b = await info(); across = (b.x - from.qx) * from.ux + (b.z - from.qz) * from.uz; }
    await page.keyboard.up('KeyW');
    const up = b.y - a.y, pass = across >= from.d - 2.6 && b.kmh > 4;
    if (pass) curbGood++;
    curbInfo.push(`${(across - 1.5).toFixed(1)}מ'/${b.kmh.toFixed(0)}קמ"ש/+${up.toFixed(2)}`);
    await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), id = P.vehicle(); P.exit(true); T.step(5); if (id) V.despawn(id); });
  }
  ok('עולים על מדרכה בלי להיתקע', curbN > 0 && curbGood === curbN, `${curbGood} מתוך ${curbN}: ${curbInfo.join(' · ')}`);

  // ---------- ירידה: מחפשים כביש תלול וישר ----------
  const hill = await page.evaluate(() => {
    const W = window.__TC3D.api('world');
    let best = null;
    for (let x = 100; x < 4000; x += 23) for (let z = 100; z < 3000; z += 23) {
      const q = W.nearestRoad(x, z, 12);
      if (!q || q.bridge) continue;
      for (const h of [q.heading, q.heading + Math.PI]) {
        const fx = Math.sin(h), fz = -Math.cos(h);
        let straight = true;
        for (const d of [20, 40, 60]) { const p = W.nearestRoad(q.x + fx * d, q.z + fz * d, 8); if (!p || Math.hypot(p.x - q.x - fx * d, p.z - q.z - fz * d) > 1.5) { straight = false; break; } }
        if (!straight) continue;
        const g = (W.heightAt(q.x, q.z) - W.heightAt(q.x + fx * 60, q.z + fz * 60)) / 60;
        if (g > 0.04 && g < 0.16 && (!best || g > best.g)) best = { x: q.x, z: q.z, h, g };
      }
    }
    return best;
  });
  if (hill) {
    await mount(hill.x, hill.z, hill.h);
    await page.keyboard.down('KeyW'); await step(100); await page.keyboard.up('KeyW');
    let m = 0, last = null;
    for (let k = 0; k < 24; k++) { await step(10); last = await info(); m = Math.max(m, last.kmh); }
    ok('בירידה מתגלגלים מהר יותר (בלי לדווש)', m > 24, `שיפוע ${(hill.g * 100).toFixed(0)}%, עד ${m.toFixed(1)} קמ"ש, מקום (${Math.round(hill.x)}, ${Math.round(hill.z)})`);
  } else ok('נמצא כביש בירידה', false);

  // ---------- שמירה וטעינה ----------
  await mount(palm.x, palm.z, trunkH);
  const b4 = await info();
  await page.evaluate(() => window.__TC3D.save('bk'));
  await page.evaluate(() => { const T = window.__TC3D; T.api('player').exit(true); T.api('player').teleport(2000, 1500, 0); T.step(60); });
  await page.evaluate(async () => { await window.__TC3D.load('bk'); window.__TC3D.step(60); });
  const af = await info();
  ok('שמירה וטעינה על אופניים', af.mode === 'drive' && af.type === 'bicycle' && Math.hypot(af.x - b4.x, af.z - b4.z) < 2, `${af.mode} ${af.type}, ${Math.hypot(af.x - b4.x, af.z - b4.z).toFixed(1)} מ'`);

  // ---------- מים ----------
  const sea = await page.evaluate(() => {
    const W = window.__TC3D.api('world');
    for (let l = 40; l < 200; l += 5) { const x = 380 + l, z = 1120 + l * 0.3; if (W.isWater(x, z) && W.heightAt(x, z) < -1.5) return { x, z }; }
    return null;
  });
  if (sea) {
    await page.evaluate((s) => { const T = window.__TC3D, P = T.api('player'); T.api('vehicles').teleport(P.vehicle(), { x: s.x, z: s.z, heading: 0 }); T.step(600); }, sea);
    const w = await info();
    const wet = await page.evaluate((q) => { const W = window.__TC3D.api('world'); return W.isWater(q.x, q.z) && W.heightAt(q.x, q.z) < -0.5; }, w);
    ok('כניסה למים — חוזרים ליבשה', !wet, `${w.mode} ${w.type || ''} (${Math.round(w.x)}, ${Math.round(w.z)})`);
  } else ok('נמצאה נקודת ים', false);

  // ---------- קנייה בסוכנות ----------
  await standAt(2000, 1500);
  const buy = await page.evaluate(() => {
    const T = window.__TC3D, E = T.api('economy'), V = T.api('vehicles');
    E.unlock('garage'); // הסוכנות נפתחת במשימה 2
    E.add(5000, 'test');
    const got = E.buyVehicle('bicycle');
    T.step(10);
    const v = V.list().filter((q) => q.type === 'bicycle' && q.driver === 'none').pop();
    return { got, v: v ? { x: v.x, z: v.z, h: v.heading } : null };
  });
  if (buy.v) {
    await standAt(buy.v.x + Math.cos(buy.v.h) * 1.2, buy.v.z + Math.sin(buy.v.h) * 1.2);
    await tap('KeyE'); await step(30);
    const a = await info();
    await page.keyboard.down('KeyW'); await step(180); await page.keyboard.up('KeyW');
    const b = await info();
    ok('קונים בסוכנות ורוכבים', buy.got && a.type === 'bicycle' && Math.hypot(b.x - a.x, b.z - a.z) > 5, `${a.type}, נסע ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} מ'`);
  } else ok('קונים בסוכנות ורוכבים', false, `buyVehicle=${buy.got}, בלי רכב`);

  // ---------- המתקן מתמלא שוב כשהשחקן רחוק ----------
  {
    const r = sample.out[0];
    const full = () => page.evaluate((i) => window.__TC3D.api('city').bikeRacks()[i].full, r.i);
    const bikesAt = () => page.evaluate((r) => window.__TC3D.api('vehicles').list().filter((v) => v.type === 'bicycle' && Math.hypot(v.x - r.x, v.z - r.z) < 2).length, r);
    await standAt(r.x + Math.cos(r.heading) * 1.1, r.z + Math.sin(r.heading) * 1.1);
    await tap('KeyE'); await step(20); await tap('KeyE'); await step(20);
    const taken = !(await full()) && (await bikesAt()) === 1;
    await standAt(r.x + 60, r.z); await step(90);
    const nearStill = !(await full());
    await standAt(2000, 1500); await step(120);
    const refilled = await full(), left = await bikesAt();
    ok('המתקן מתמלא שוב כשרחוקים (ולא כשקרובים)', taken && nearStill && refilled && left === 0, `נלקח ${taken}, ב-60 מ' עוד ריק ${nearStill}, מרחוק מלא ${refilled}, אופניים במקום ${left}`);
  }

  // ---------- משימה קודמת: מטרה של משימה ליד המתקן — בלי הנחיה ----------
  const rk = sample.out[0];
  const near = await page.evaluate((r) => {
    const W = window.__TC3D.api('world');
    const c = [[r.x + Math.cos(r.heading) * 1.1, r.z + Math.sin(r.heading) * 1.1], [r.x - Math.cos(r.heading) * 1.1, r.z - Math.sin(r.heading) * 1.1]];
    const d = c.map(([x, z]) => { const q = W.nearestRoad(x, z, 60); return q ? Math.hypot(q.x - x, q.z - z) : 1e9; });
    return d[0] <= d[1] ? c[0] : c[1];
  }, rk);
  await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'); if (P.mode() === 'drive') P.exit(true); P.teleport(2000, 1500, 0); T.step(1200); });
  await standAt(near[0], near[1]);
  const free = await info();
  await page.evaluate((r) => { const M = window.__TC3D.api('missions'); window.__act = M.active; M.active = () => ({ id: 'x', target: { x: r.x, z: r.z } }); window.__TC3D.step(30); }, rk);
  const busy = await info();
  await tap('KeyE'); await step(10);
  const busyE = await info();
  await page.evaluate(() => { window.__TC3D.api('missions').active = window.__act; window.__TC3D.step(30); });
  const back = await info();
  ok('משימה במקום — ההנחיה של האופניים לא מופיעה', hint(free) && !hint(busy) && busyE.type !== 'bicycle' && hint(back), `${hint(free)} → ${hint(busy)} (${busyE.type || busyE.mode}) → ${hint(back)}`);

  // ---------- בלי תוכניות שיידר חדשות בעלייה על אופניים ----------
  const progs = () => page.evaluate(() => window.__TC3D.api('render').renderer().info.programs.map((p) => p.cacheKey));
  await step(10); await page.waitForTimeout(500); await step(10);
  const p0 = await progs();
  await tap('KeyE');
  for (let k = 0; k < 20; k++) await step(3);
  const onBike = await info(), p1 = await progs();
  const added = p1.filter((k) => !p0.includes(k));
  ok('עלייה על אופניים — בלי תוכנית פרטים חדשה', onBike.type === 'bicycle' && !added.some((k) => k.includes('tc3d-detail')), `חדשות: ${added.length}${added.length ? ' — ' + added.map((k) => k.slice(-40)).join(' | ') : ''}`);

  // ---------- משטרה והתנגשויות ----------
  await mount(palm.x, palm.z, trunkH);
  await page.evaluate(() => { const T = window.__TC3D; T.api('police').setWanted(2, 'test'); });
  await page.keyboard.down('KeyW');
  for (let k = 0; k < 40; k++) await step(30);
  await page.keyboard.up('KeyW');
  const pol = await info();
  const lvl = await page.evaluate(() => window.__TC3D.api('police').wanted());
  ok('מבוקש על אופניים — המשחק ממשיך', ['drive', 'foot'].includes(pol.mode) && Number.isFinite(pol.x), `רמה ${lvl}, ${pol.mode} ${pol.type || ''}`);
  await page.evaluate(() => { const T = window.__TC3D; T.api('police').setWanted(0, 'test'); T.step(60); });
  // אל קיר בניין בעשרים וכמה קמ"ש, ואז מכונית שנכנסת באופניים
  await mount(palm.x, palm.z, trunkH + Math.PI / 2);
  await page.keyboard.down('KeyW'); for (let k = 0; k < 30; k++) await step(20); await page.keyboard.up('KeyW');
  const hitWall = await info();
  await mount(palm.x, palm.z, trunkH);
  const rammed = await page.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), id = P.vehicle(), v = V.get(id);
    const car = V.spawn('sedan', { x: v.x - Math.sin(v.heading) * 12, z: v.z + Math.cos(v.heading) * 12, heading: v.heading }, { driver: 'ai' });
    for (let k = 0; k < 90; k++) { V.setControls(car, { throttle: 1 }); T.step(2); }
    const q = V.get(id); V.despawn(car);
    return { x: q.x, y: q.y, moved: Math.hypot(q.x - v.x, q.z - v.z), damage: q.damage, destroyed: q.destroyed, mode: P.mode() };
  });
  ok('התנגשות בקיר ומכונית שנכנסת — בלי שבירה', Number.isFinite(hitWall.y) && Number.isFinite(rammed.y) && rammed.mode === 'drive', `קיר: ${hitWall.kmh.toFixed(0)} קמ"ש; מכונית: זזו ${rammed.moved.toFixed(1)} מ', נזק ${rammed.damage.toFixed(2)}${rammed.destroyed ? ' הרוסים' : ''}`);
  await tap('KeyE'); // בתנועה: קודם בולמים ואז יורדים
  for (let k = 0; k < 12 && (await info()).mode !== 'foot'; k++) await step(60);
  ok('אחרי התנגשות יורדים', (await info()).mode === 'foot');

  ok('בלי שגיאות', errors.length === 0, errors.slice(0, 5).join(' | '));
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`${n - fail}/${n}`);
process.exit(fail ? 1 : 0);

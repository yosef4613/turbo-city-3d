#!/usr/bin/env node
// "אחראי המגדל" — שחקן אמיתי: מקלדת ועכבר אמיתיים (playwright), מהשער ועד השכר. הצעדים ידניים (?test&keys) כדי שזה יהיה מהיר ויציב.
// 1. נכנסים בהליכה בשער בלי משימה → משקיפים: השדה עובד, מסתכלים בגרירה ובחצים, משקפת בגלגלת, נקודות, עמדה מהלוח ומהמכ״ם, F יורד.
// 2. מהתא לוחצים "1. יום רגיל" → המשמרת מתחילה למעלה; את ההוראות נותנים במקשים (↑↓ ←→ F) ובעכבר, עד הסיכום והשכר.
// 3. --all: כל חמש המשמרות, והתואר. שימוש: node tests/jobs/tower_player.mjs [--no-build] [--all] [--shots dir] [--only watch]
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { openGame, ok, finish, build, ROOT } from './career_helpers.mjs';
const argv = process.argv.slice(2), SH = argv.includes('--shots') ? argv[argv.indexOf('--shots') + 1] : null, ALL = argv.includes('--all'), ONLY = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : '';
build(argv);
const G = await openGame('?test&keys&seed=3&tod=10&nomenu', { width: 1280, height: 720 }), { page, errors } = G;
const step = (n) => page.evaluate((k) => { window.__TC3D.step(k); }, n), ev = (f, a) => page.evaluate(f, a);
const press = async (k) => { await page.keyboard.down(k); await step(2); await page.keyboard.up(k); await step(1); };
const shot = async (name) => { if (!SH) return; fs.mkdirSync(SH, { recursive: true }); await ev(() => { for (let i = 0; i < 3; i++) window.__TC3D.render(); }); await page.waitForTimeout(250); const png = path.join(SH, name + '.png'); await page.screenshot({ path: png }); spawnSync('convert', [png, '-quality', '84', png.replace('.png', '.jpg')]); fs.unlinkSync(png); console.log('  📷', name); };
const dbg = () => ev(() => { const d = window.__career('tower').debug(), a = window.__TC3D.api('missions').active(); return { on: !!d, phase: d && d.phase, mode: d && d.mode, active: a && a.id, obj: a && a.objective, cam: window.__TC3D.api('player').cameraMode(), ctl: window.__TC3D.api('player').controlEnabled(), atc: window.__TC3D.api('traffic').transit().atc.on(), V: d && d.st.look ? { yaw: d.st.look.V.yaw, pitch: d.st.look.V.pitch, fov: d.st.look.V.fov, mode: d.st.look.V.mode } : null, pt: d && d.st.M ? d.st.M.pt : null, money: window.__TC3D.api('economy').money() }; });
try {
  await ev(() => { const T = window.__TC3D; window.__jobs.prepare(); T.api('economy').unlock('jobs:tower'); T.step(200); if (T.api('player').vehicle()) T.api('player').exit(true); T.api('player').teleport(2250, 3391, Math.PI); T.step(90); });
  const reach = await ev(() => { const T = window.__TC3D; return { place: T.api('ui').placeNear && T.api('ui').placeNear(), job: T.api('missions').jobs().find((j) => j.id === 'tower'), gate: !!T.api('render').scene().getObjectByName('tower-gate'), desc: window.__career('tower').desc }; });
  ok('השער עומד במקומו, והמשמרת פתוחה בטלפון ובמקום', reach.gate && reach.job && reach.job.available, JSON.stringify(reach)); await shot('gate');
  // ---------- 1. השקפה ----------
  await ev(() => { window.__TC3D.api('player').view(Math.PI, 0); }); await page.keyboard.down('KeyW');
  let d; for (let i = 0; i < 60; i++) { await step(8); d = await dbg(); if (d.phase === 'work') break; } await page.keyboard.up('KeyW'); await step(30); d = await dbg();
  ok('נכנסים בהליכה ומשקיפים: בלי משמרת, השדה בקצב שלו', d.phase === 'work' && d.mode === 'watch' && d.cam === 'cut' && !d.atc, JSON.stringify(d));
  const m0 = await ev(() => { const q = window.__TC3D.api('traffic').transit().atc.live(); return q.map((p) => p.id + p.phase).join(); });
  const a0 = d.V; await page.mouse.move(720, 330); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(720 - i * 30, 330 + i * 4); await page.mouse.up(); await step(40); const a1 = (await dbg()).V;
  ok('גרירת עכבר מסובבת את המבט', Math.abs(a1.yaw - a0.yaw) > 0.15, `${a0.yaw.toFixed(2)} → ${a1.yaw.toFixed(2)}`);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100); await step(50); const a2 = (await dbg()).V;
  ok('גלגלת — המשקפת מקרבת', a2.fov < a1.fov * 0.55, `${a1.fov.toFixed(1)}° → ${a2.fov.toFixed(1)}°`);
  await page.keyboard.down('ArrowLeft'); await step(40); await page.keyboard.up('ArrowLeft'); await step(20); const a3 = (await dbg()).V; ok('חצים מסתכלים', Math.abs(a3.yaw - a2.yaw) > 0.05, `${a2.yaw.toFixed(2)} → ${a3.yaw.toFixed(2)}`);
  const pts = await page.$$eval('.tc-tw .pts button', (b) => b.map((x) => x.textContent)); ok('נקודות: המסלול, הציר, המטען, המיון והכלים', ['המסלול', 'ציר ההסעה', 'אולם המיון'].every((n) => pts.includes(n)) && pts.length >= 7, pts.join(' · '));
  for (const n of pts) { await page.click(`.tc-tw .pts button:text-is("${n}")`); await step(70); if (/מטען|תובלה|מיון/.test(n)) await shot('pt_' + (/מיון/.test(n) ? 'hall' : 'cargo')); }
  await press('KeyX'); await step(60); ok('Z / X עוברים נקודה', !!(await dbg()).pt, (await dbg()).pt);
  const rows = await page.$$eval('.tc-tw .r', (r) => r.map((x) => ({ g: x.querySelector('.g').textContent, n: x.querySelectorAll('.v .p').length }))); ok('לוח השדה: שורה לכל עמדה תפוסה, עם השירותים', rows.length >= 8 && rows.filter((r) => r.n).length >= 6, rows.map((r) => r.g + ':' + r.n).join(' '));
  await page.click('.tc-tw .r >> nth=1'); await step(90); d = await dbg(); ok('לחיצה על שורה — מסתכלים על העמדה', /^s:/.test(d.pt || ''), d.pt); await shot('board');
  for (let i = 0; i < 4; i++) { await page.mouse.move(760, 300); await page.mouse.wheel(0, -100); } await step(60); await shot('binoculars');
  const perf = await ev(() => { const T = window.__TC3D; T.render(); const i = T.api('render').renderer().info.render, c = window.__career('tower').debug().st; const t0 = performance.now(); for (let k = 0; k < 40; k++) { c.screen.sync(); c.screen.radar(k); } return { calls: i.calls, tris: i.triangles, ms: +((performance.now() - t0) / 40).toFixed(2) }; }); console.log('  עלות:', JSON.stringify(perf));
  for (let i = 0; i < 20; i++) await step(60); const m1 = await ev(() => window.__TC3D.api('traffic').transit().atc.live().map((p) => p.id + p.phase).join()); ok('השדה עובד לבד בזמן שמסתכלים', m0 !== m1);
  await press('KeyF'); await step(60); d = await dbg(); ok('F — יורדים: המצלמה, השליטה והמסך חוזרים', !d.active && d.ctl && d.cam !== 'cut' && !(await page.$('.tc-tw')), JSON.stringify(d));
  // ---------- 2. משמרת מהתא ----------
  if (ONLY !== 'watch') {
    const ONE = argv.includes('--shift') ? argv[argv.indexOf('--shift') + 1].split(',') : null;   // --shift s3,s4: רק אלה, כשהקודמות כבר פתוחות
    if (ONE) await ev((n) => { const m = window.__career('tower')._mem(); for (let i = 1; i < n; i++) m.stars['s' + i] = 3; }, +ONE[0].slice(1));
    const shifts = ONE || (ALL ? ['s1', 's2', 's3', 's4', 's5'] : ['s1']);
    for (const id of shifts) {
      await ev(() => { const P = window.__TC3D.api('player'); P.teleport(2250, 3391, Math.PI); window.__TC3D.step(30); P.view(Math.PI, 0); }); await page.keyboard.down('KeyW'); for (let i = 0; i < 80; i++) { await step(8); d = await dbg(); if (d.phase === 'work') break; } await page.keyboard.up('KeyW'); await step(20);
      const list = await page.$$eval('.tc-tw .lst button', (b) => b.map((x) => x.textContent + (x.disabled ? ' ✕' : ''))); await page.click(`.tc-tw .lst button[data-s="${id}"]`);
      for (let i = 0; i < 60; i++) { await step(10); d = await dbg(); if (d.mode === id && d.phase === 'work') break; }
      ok(`${id}: לוחצים על המשמרת בתא, והיא מתחילה למעלה`, d.mode === id && d.phase === 'work' && d.atc, list.slice(0, 6).join(' | '));
      const before = d.money, used = { key: 0, mouse: 0 }; let snapd = {}, t = 0;
      for (; t < 900; t++) {
        const q = await ev(() => { const c = window.__career('tower').debug(); if (!c || !c.shift || c.phase !== 'work') return { end: true, phase: c && c.phase }; const sh = c.shift, A = sh.active(); for (const it of A) if (it.req && it.hold <= 0) { const k = sh.advise(it); if (k >= 0) return { id: it.id, i: A.indexOf(it), cur: A.indexOf(c.sel), k, sel: it.sel, n: it.opts.length, req: it.req, opt: it.opts[k].id, len: A.length }; } return { t: sh.S.t, ev: sh.S.debris && sh.S.debris.on }; });
        if (q.end) break;
        if (q.id != null) {
          if ((used.key + used.mouse) % 2) { // בעכבר: הכרטיס ואז הכפתור
            await step(16); const sel = `.tc-tw .c[data-id="${q.id}"]`; if (await page.$(sel)) { await page.click(sel + ' .t'); await step(16); const b = await page.$(`${sel} .o button[data-k="${q.k}"]`); if (b) { await b.click(); used.mouse++; } } await step(4);
          } else { // במקשים
            let c = q.cur; for (let g = 0; c !== q.i && g < 8; g++) { await press('ArrowDown'); c = await ev(() => { const x = window.__career('tower').debug(); return x.shift.active().indexOf(x.sel); }); }
            for (let g = 0; g < 8; g++) { const s = await ev((id) => { const it = window.__career('tower').debug().shift.active().find((x) => x.id === id); return it && it.req ? it.sel : -1; }, q.id); if (s < 0 || s === q.k) break; await press('ArrowLeft'); }
            await press('KeyF'); used.key++;
          }
          if (id === 's1' && !snapd.cab && q.req === 'gate') { snapd.cab = 1; await step(40); await shot('shift'); }
          if (!snapd[q.opt] && ['stop', 'follow', 'fuel'].includes(q.opt)) { snapd[q.opt] = 1; await step(60); await shot(id + '_' + q.opt); }
        }
        await ev(() => { window.__TC3D.simOnly(60); });
      }
      await step(20); d = await dbg(); const end = await page.$eval('.tc-tw .end', (e) => e.innerText.replace(/\n+/g, ' | ')).catch(() => ''); await shot('end_' + id);
      ok(`${id}: המשמרת נגמרה בסיכום עם כוכבים`, /★/.test(end), `${t} צעדים · ${used.key} במקשים, ${used.mouse} בעכבר · ${end}`);
      await press('KeyF'); await step(60); d = await dbg(); const e = await ev(() => (window.__TC3D.events(400).filter((x) => x.type === 'tower:done').pop() || {}).payload);
      ok(`${id}: השכר נכנס, והשחקן ליד השער`, !d.active && d.money > before && d.ctl && !d.atc && e && e.mode === id && e.near === 0, `₪${d.money - before} ${JSON.stringify(e)}`);
      await ev(() => { for (let i = 0; i < 10; i++) window.__TC3D.step(60); });
    }
    const s = await ev(async () => { const T = window.__TC3D, C = window.__career('tower'), m = JSON.parse(JSON.stringify(C._mem())), desc = C.desc; await T.save('tower'); C._mem().stars = {}; C._mem().title = false; await T.load('tower'); T.step(20); return { m, desc, back: JSON.parse(JSON.stringify(C._mem())) }; });
    ok('ההתקדמות נשמרת ונטענת עם המשחק', JSON.stringify(s.back) === JSON.stringify(s.m), JSON.stringify(s.back));
    if (!ONE) ok(ALL ? 'אחרי החמישית — התואר "אחראי המגדל"' : 'המשמרת הבאה נפתחה', ALL ? s.m.title === true : s.m.stars.s1 > 0 && /שעת עומס/.test(s.desc), JSON.stringify(s)); if (ALL) { await ev(() => { const P = window.__TC3D.api('player'); P.teleport(2250, 3390, Math.PI); window.__TC3D.step(90); }); await shot('gate_title'); }
  }
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 4).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); await shot('crash').catch(() => {}); }
await G.close(); finish();

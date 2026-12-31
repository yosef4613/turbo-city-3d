#!/usr/bin/env node
// r9-planes: מסוקי העבודה. TC3D_DIST=<בנייה> node tests/air/work.mjs [--part trips|fire] [--sec 420] [--trace]
// trips — אמבולנס, חילוץ ותובלה יוצאים, לא עוברים דרך בניינים ולא נשארים תקועים, וחוזרים · fire — שרפה אמיתית: שאיבה מהים, הטלה, והאש נחלשת מהמים שלו
import { start, ok, finish, argv } from './lib.mjs';
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; }, part = opt('part', ''), SEC = +opt('sec', 420), trace = argv.includes('--trace');
const B = await start();
try {
  const { page, errors } = await B.open('?test&keys&nosave&nomenu&seed=7&quality=low&tod=11');
  await page.evaluate(() => { const T = window.__TC3D; T.api('player').teleport(2560, 3440, 0); T.stepOnly(60); window.W = T.api('air').work(); });
  const run = (sec, ids) => page.evaluate(async ([sec, ids]) => {
    const T = window.__TC3D, W = window.W, R = { log: [], hit: [], seen: {}, max: 0 }, C = T.api('city'); for (const id of ids) W.send(id); let last = {};
    for (let i = 0; i < sec * 4; i++) {
      T.stepOnly(15); const L = W.state();
      for (const s of L) { const k = s.mode + s.i; if (last[s.id] !== k) { R.log.push([Math.round(i / 4), s.id, s.mode, s.i, s.x, s.y, s.z, s.load || '']); last[s.id] = k; } (R.seen[s.id] = R.seen[s.id] || new Set()).add(s.mode);
        if (s.mode === 'go' || s.mode === 'drop') { const r = W.roof(s.x, s.z); if (s.y < r - 1 && R.hit.length < 12) R.hit.push([s.id, s.x, s.y, s.z, Math.round(r)]); } }
      if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0));
      if (sec > 60 && ids.length && i > 200 && ids.every((id) => { const s = L.find((q) => q.id === id); return s.mode === 'rest' && s.n > 0; })) { R.t = i / 4; break; }
    }
    R.seen = Object.fromEntries(Object.entries(R.seen).map(([k, v]) => [k, [...v]])); R.end = W.state(); return R;
  }, [sec, ids]);
  if (!part || part === 'trips') {
    const r = await run(SEC, ['medevac', 'rescue', 'cargo']); if (trace) for (const l of r.log) console.log(l.join(' '));
    const e = Object.fromEntries(r.end.map((s) => [s.id, s]));
    ok('האמבולנס יצא, נחת בקריאה וחזר למנחת', e.medevac.n > 0 && r.seen.medevac.includes('land') && r.log.some((l) => l[1] === 'medevac' && l[2] === 'rest' && l[0] > 20), JSON.stringify(e.medevac));
    ok('החילוץ סייר עם הכננת וחזר', e.rescue.n > 0 && r.seen.rescue.includes('hover') && r.log.some((l) => l[1] === 'rescue' && l[2] === 'rest' && l[0] > 20), JSON.stringify(e.rescue));
    ok('התובלה העבירה מכולה בין הנמל לשדה', e.cargo.n > 0 && e.cargo.load === 'yard', JSON.stringify(e.cargo));
    ok('אף מסוק לא עבר דרך בניין', !r.hit.length, JSON.stringify(r.hit.slice(0, 5)));
  }
  if (!part || part === 'fire') {
    const f = await page.evaluate(() => { const T = window.__TC3D, F = T.api('traffic').fire(); T.api('player').teleport(1700, 1500, 0); T.stepOnly(120); let k = false; for (const r of [200, 350, 500]) if (!k) k = F.start(1700, 1500, 0, r); F.air.lead = true; return { k, s: F.state() }; });
    ok('שרפה נדלקה', f.k, JSON.stringify(f.s && [f.s.x, f.s.z]));
    const r = await run(150, ['fire']); if (trace) for (const l of r.log) console.log(l.join(' '));
    const g = await page.evaluate(() => { const F = window.__TC3D.api('traffic').fire(); return { hits: F.air.hits || 0, st: F.state() }; });
    ok('מסוק הכיבוי שאב, הטיל, והמים פגעו באש', r.seen.fire.includes('drop') && g.hits > 10, JSON.stringify({ seen: r.seen.fire, hits: g.hits, heat: g.st && g.st.heat }));
  }
  ok('אין שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
} finally { await B.close(); }
finish();

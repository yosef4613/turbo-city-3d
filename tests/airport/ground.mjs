#!/usr/bin/env node
// בדיקת שירותי הקרקע בשדה התעופה (src/systems/traffic/airport/ground/).
// חלק א׳ (node, בלי דפדפן): סבב מלא לכל סוג מטוס בעמדה אמיתית — G1 צר־גוף, G3 רחב־גוף, G2 אזורי (ביד), R2 טורבו־פרופ
//   ו-R1 אזורי (מרוחקות: מדרגות, אוטובוס ונוסעים, חשמל), K1 מטען. בודק: כל שירות הגיע ועבד (מסוע הורם, תא הקייטרינג
//   עלה לסף, צינור הדלק חובר, המדרגות נפתחו), המזוודות ירדו ועלו (n+n), סדים וקונוסים, המטוס "מוכן", הגורר הגיע
//   והתחבר, הכלים חזרו לחניון — ואף כלי לא נכנס לגוף של מטוס ולא עבר כלי גבוה מתחת לכנף.
// חלק ב׳ (דפדפן, ?test): השדה החי עם שירותי הקרקע — נחיתות והמראות ממשיכות (תנועה כל ≤ 4.2 דק׳), מטוס יוצא רק אחרי
//   שהסבב שלו גמור, המכוון מנפנף, רכבות מזוודות נכנסות לטרמינל, 0 הפרות, דטרמיניזם, תקציב ציור (≤ 7 קריאות,
//   ≤ 75 אלף משולשים ליד הרחבה; רחוק — מוסתר), ואין שגיאות בקונסול.
// שימוש: node tests/airport/ground.mjs [--no-build] [--fast] [--node-only]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2), FAST = argv.includes('--fast'), NODE_ONLY = argv.includes('--node-only'), WEB_ONLY = argv.includes('--web-only');
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---------- חלק א׳: node ----------
if (!WEB_ONLY) {
  const { airportLayout, standOriginZ, PLANE_INFO, filletPath, sampleAt } = await import(path.join(ROOT, 'src/systems/traffic/airport/layout.js'));
  const { createGroundSim } = await import(path.join(ROOT, 'src/systems/traffic/airport/ground/sim.js'));
  const { shapeOf } = await import(path.join(ROOT, 'src/systems/traffic/airport/ground/plan.js'));
  const D = path.join(ROOT, 'data/world/');
  const w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8'));
  const merge = (t, s) => { for (const k in s) { if (Array.isArray(s[k])) t[k] = (t[k] || []).concat(s[k]); else if (s[k] && typeof s[k] === 'object') merge(t[k] = t[k] || {}, s[k]); } };
  for (const p of w.parts || []) merge(w, JSON.parse(fs.readFileSync(D + p, 'utf8')).data);
  const L = airportLayout(w);
  const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const STANDS = [...new Set([...L.stands, ...((L.ga && L.ga.stands) || [])])];
  const CASES = [['G1', 'AC-NB-01'], ['G3', 'AC-MW-01'], ['G2', 'AC-RJ-01'], ['R2', 'AC-TP-01'], ['K1', 'AC-CG-01'], ['G3', 'AC-LG-01'], ['G2', 'AC-QJ-01'], ['R3', 'AC-TB-01'], ['G6', 'AC-XW-01'], ['G3', 'AC-XG-01'], ['K1', 'AC-HC-01'], ['GA', 'AC-BJ-01'], ['GA', 'AC-PR-01']].filter(([sid, ty]) => sid !== 'GA' || STANDS.some((q) => q.ga && q.types.includes(ty)));
  for (const [sid, type] of CASES) {
    const s = sid === 'GA' ? STANDS.find((q) => q.ga && q.types.includes(type)) : L.stands.find((q) => q.id === sid);
    const evs = [];
    const sim = createGroundSim({ layout: L, rng: mul(5), emit: (t, p) => evs.push([t, p]) });
    const I = PLANE_INFO[type], zo = standOriginZ(s, type);
    const p = { id: 'T1', type, info: I, stand: s, phase: 'taxi_in', t: 0, x: s.x, z: zo + I.mainZ + 60, y: L.ground + 0.07, nx: s.x, nz: zo + 60, heading: 0, v: 3, path: [{ x: s.x, z: zo + 60, s: 0 }, { x: s.x, z: zo, s: 60 }], s: 0 };
    const planes = [p];
    const seen = { work: new Set(), ramp: 0, lift: 0, hose: 0, stairs: 0, marshalWave: 0, marshalStop: 0, pax: 0, items: 0, maxV: 0 };
    const viol = [];
    const dt = 1 / 30;
    let t = 0;
    const tick = () => {
      sim.update(dt, planes); t += dt;
      const d = sim.debug();
      for (const v of d.vehicles) {
        if (v.state === 'work') seen.work.add(v.kind);
        if (v.kind === 'belt') seen.ramp = Math.max(seen.ramp, v.anim.ramp);
        if (v.kind === 'cater') seen.lift = Math.max(seen.lift, v.anim.lift);
        if (v.kind === 'fuel') seen.hose = Math.max(seen.hose, v.anim.hose);
        if (v.kind === 'stairs') seen.stairs = Math.max(seen.stairs, v.anim.lift);
      }
      for (const wk of d.workers) { if (wk.role === 'marshal' && wk.pose === 'wave') seen.marshalWave++; if (wk.role === 'marshal' && wk.pose === 'stop') seen.marshalStop++; if (wk.role === 'pax') seen.pax++; }
      seen.items = Math.max(seen.items, d.items);
      seen.maxV = Math.max(seen.maxV, d.vehicles.length);
      if (Math.round(t * 30) % 15 === 0) for (const b of sim.audit()) if (viol.length < 5) viol.push(b);
    };
    // הסעה לעמדה (60 מ' ב-20 שנ׳) → עצירה (docking 22 שנ׳) → חונה
    for (let k = 0; k < 20 * 30; k++) { p.s = Math.min(60, p.s + 3 * dt); p.nz = zo + 60 - p.s; p.z = p.nz + I.mainZ; tick(); }
    p.phase = 'docking'; p.t = 0; p.nz = zo; p.z = zo + I.mainZ;
    for (let k = 0; k < 22 * 30; k++) { p.t += dt; tick(); }
    p.phase = 'parked';
    const S = shapeOf(type);
    let readyAt = null;
    for (let k = 0; k < (S.dwell + 120) * 30 && readyAt === null; k++) { p.t += dt; tick(); if (sim.ready(p)) readyAt = Math.round(t); }
    const snap = sim.snapshot(), st = snap.stands[0] || {};
    sim.requestPush(p);
    let hooked = null;
    for (let k = 0; k < 200 * 30 && hooked === null; k++) { p.t += dt; tick(); if (sim.pushReady(p)) hooked = Math.round(t - readyAt); }
    // דחיפה: 40 מ' לאחור, ואז הנעה — הגורר צמוד, אחר כך מתנתק וחוזר
    p.phase = 'undock'; for (let k = 0; k < 10 * 30; k++) tick();
    // הדחיפה כמו ב-ops.js (pushPath): הראשיים לאחור עד ציר ההסעה ופנייה מזרחה; האף בכיוון ההפוך לתנועה
    p.phase = 'pushback'; let tugGap = 0;
    const PP = filletPath([[p.x, p.z], [p.x, I.span > 50 ? L.taxi.zH : L.taxi.z], [s.x + 44, I.span > 50 ? L.taxi.zH : L.taxi.z]], 34, 1.5), _q = {};
    p.path = PP; p.v = 1.5;
    for (let ss = 0; ss <= PP[PP.length - 1].s; ss += 1.5 * dt) {
      p.s = ss;
      sampleAt(PP, ss, _q); p.x = _q.x; p.z = _q.z; p.heading = (_q.h + Math.PI) % (2 * Math.PI);
      p.nx = p.x + Math.sin(p.heading) * I.mainZ; p.nz = p.z - Math.cos(p.heading) * I.mainZ; tick();
      const tug = sim.debug().vehicles.find((v) => v.kind === 'push');
      if (tug) tugGap = Math.max(tugGap, Math.abs(Math.hypot(tug.x - p.nx, tug.z - p.nz) - (-S.nz + 0.45 + 2.75)));
    }
    const turn = sim.turn('T1');
    p.phase = 'start'; p.v = 0; for (let k = 0; k < 30 * 30; k++) tick();
    p.phase = 'taxi_out'; p.y = L.ground + 50; // התרחק (כבר לא על הרחבה)
    let back = null;
    for (let k = 0; k < 260 * 30 && back === null; k++) { tick(); if (sim.debug().vehicles.length === 0) back = Math.round(t); }
    const remote = !s.bridge, belt = !!S.E.belt, cargo = !!S.E.cargo, nose = !!S.E.nose;
    // כל השירותים של הסוג (החוזה: ground.turn) — מה שהתכנון של הסוג דורש, ועוד מה שחייב להיות לפי סוג המטוס
    const need = s.ga ? ['fuel', ...(type === 'AC-BJ-01' ? ['gpu', 'lav', 'crew'] : [])] : [...(nose ? [] : ['train']), 'fuel', 'water', 'lav', ...(belt ? ['belt'] : []), ...(!cargo ? ['cater', 'clean'] : []), ...(cargo && !nose && type !== 'AC-CG-01' ? ['loader'] : []), ...(remote ? ['gpu'] : []), ...(remote && !cargo ? ['stairs', 'bus'] : [])];
    const missing = need.filter((k) => !seen.work.has(k));
    const tag = `${sid} ${I.he}`;
    ok(`${tag}: כל השירותים הגיעו ועבדו`, missing.length === 0, `עבדו: ${[...seen.work].join(', ')}${missing.length ? ' · חסרים: ' + missing.join(', ') : ''}`);
    if (!nose && !s.ga) ok(`${tag}: המזוודות ירדו ועלו (n+n)`, st.bags && st.bags[0] === st.bags[2] && st.bags[1] === st.bags[2] && st.bags[2] >= 14, JSON.stringify(st.bags));
    ok(`${tag}: מכוון (מנפנף ועוצר), ${st.items || 0} סדים וקונוסים`, seen.marshalWave > 0 && seen.marshalStop > 0 && seen.items >= 9, `wave ${seen.marshalWave}, stop ${seen.marshalStop}, items ${seen.items}`);
    if (belt) ok(`${tag}: המסוע הורם לבטן`, seen.ramp >= 0.99, String(seen.ramp));
    if (!cargo && !s.ga) ok(`${tag}: תא הקייטרינג עלה לסף הדלת`, seen.lift >= 0.99, String(seen.lift));
    ok(`${tag}: צינור הדלק חובר לכנף`, seen.hose >= 0.99, String(seen.hose));
    if (remote && !cargo && !s.ga) ok(`${tag}: מדרגות ואוטובוס, נוסעים ירדו ועלו`, seen.stairs >= 0.99 && seen.pax > 0 && snap.stats.paxDown > 0 && snap.stats.paxUp > 0, `down ${snap.stats.paxDown}, up ${snap.stats.paxUp}`);
    ok(`${tag}: מוכן לדחיפה בזמן (עמידה ${S.dwell} שנ׳ ± 120)`, readyAt !== null && readyAt - 42 <= S.dwell + 120, `מוכן אחרי ${readyAt} שנ׳`);
    ok(`${tag}: הגורר הגיע והתחבר, הסדים נאספו (≤ 150 שנ׳)`, hooked !== null && hooked <= 150, `${hooked} שנ׳`);
    ok(`${tag}: בדחיפה הגורר צמוד לגלגל האף`, tugGap < 0.05, tugGap.toFixed(3));
    ok(`${tag}: ground.turn — כל השירותים גמורים בדחיפה`, !!turn && turn.services.every((q) => q.state === 'done' && q.t1 >= q.t0), turn ? turn.services.map((q) => `${q.key} ${q.t0}-${q.t1}`).join(' ') : 'אין');
    ok(`${tag}: כל הכלים חזרו לחניון`, back !== null, back !== null ? `${back} שנ׳` : JSON.stringify(sim.debug().vehicles.map((v) => [v.kind, v.state])));
    ok(`${tag}: אף כלי לא נכנס למטוס (גוף / מתחת לכנף)`, viol.length === 0, JSON.stringify(viol.slice(0, 2)));
    if (!remote) ok(`${tag}: רכבת הפריקה נכנסה לדלת הכבודה (airport:bags)`, evs.some((e) => e[0] === 'airport:bags' && e[1].dir === 'in' && e[1].n === st.bags[2]), JSON.stringify(evs.slice(0, 1)));
  }
}

// ---------- עדיפות לכלי (משימת המגדל): תשעה מטוסים מתחרים על המכליות, והמועדף מקבל ראשון ----------
if (!WEB_ONLY) {
  const A = path.join(ROOT, 'src/systems/traffic/airport/'), { airportLayout, standOriginZ, PLANE_INFO } = await import(A + 'layout.js'), { createGroundSim } = await import(A + 'ground/sim.js');
  const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts || []) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
  const L = airportLayout(w), type = 'AC-TP-01', I = PLANE_INFO[type];
  const end = (pr) => {
    let n = 5; const s = createGroundSim({ layout: L, rng: () => (n = (n * 16807) % 2147483647) / 2147483647, emit() {} });
    const P = ['G1', 'G2', 'G4', 'G5', 'G7', 'G8', 'R1', 'R2', 'R3'].map((id) => { const st = L.stands.find((q) => q.id === id), z = standOriginZ(st, type); return { id, type, info: I, stand: st, phase: 'docking', t: 0, nx: st.x, nz: z, x: st.x, z: z + I.mainZ, y: L.ground, heading: 0, v: 0 }; });
    for (let k = 0; k < 30 * 400; k++) { if (k === 1 && pr) s.prefer('R3', 'water'); s.update(1 / 30, P); if (k === 600) P.forEach((p) => { p.phase = 'parked'; }); const q = s.turn('R3').services.find((e) => e.key === 'water'); if (q.state === 'done') return q.t1; }
    return 999;
  };
  const a = end(false), b = end(true); ok('ground.prefer: השירות המועדף נגמר לפחות דקה קודם', b < a - 60, `${a} ← ${b} שנ׳`);
}

// ---------- חלק ב׳: דפדפן ----------
if (!NODE_ONLY) {
  const { chromium } = await import('playwright');
  const { serve } = await import(path.join(ROOT, 'tools/serve.mjs'));
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (q) => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /שירותי הקרקע/.test(m.text()))) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + q);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
    return { page, errors };
  };
  try {
    const { page, errors } = await open('?test&seed=3&tod=9');
    const has = await page.evaluate(() => { const g = window.__TC3D.api('render').scene().getObjectByName('airport-ground'); return !!(g && g.userData.ground); });
    ok('שירותי הקרקע נבנו (airport-ground בסצנה)', has);
    const MIN = FAST ? 12 : 17; // r9-planes: דקה נוספת — הנחיתה הראשונה מאוחרת ב-50 שנ׳, והסבב שלה צריך להיגמר בתוך החלון
    const rec = await page.evaluate(async (min) => {
      const T = window.__TC3D, G = T.api('render').scene().getObjectByName('airport-ground').userData.ground;
      const out = { moves: [], viol: [], kinds: {}, marshal: 0, undockReady: [], maxVeh: 0, carts: 0, bagsOnBelt: 0, fids: { rows: 0, bad: [], st: {}, pairs: 0, pairBad: [] } };
      const ARR_OK = { approach: ['ontime', 'approach', 'late'], flare: ['approach'], rollout: ['landed'], taxi_in: ['landed'], docking: ['atgate'], parked: ['atgate'] };
      const DEP_OK = { parked: ['ontime', 'board', 'final', 'late'], undock: ['gone'], pushback: ['gone'], start: ['gone'], taxi_out: ['gone'], hold: ['gone'], lineup: ['gone'], roll: ['dep'], rotate: ['dep'], climb: ['dep'] };
      const prev = {};
      for (let sec = 0; sec < min * 60; sec += 2) {
        T.step(120);
        const ap = T.state().traffic.transit.airport;
        const gs = ap.ground;
        for (const p of ap.planes) {
          if (prev[p.id] !== p.phase) {
            if (p.phase === 'climb' || p.phase === 'rollout') out.moves.push(sec);
            if (p.phase === 'undock') { const tn = gs.stands.find((q) => q.plane === p.id), st = !!(prev[p.id + 's'] || (tn && tn.ready));   /* הדגימה כל 2 שנ׳: הסבב יכול להיגמר והיציאה להתחיל באותה דגימה */ out.undockReady.push([p.id, st]); }
            prev[p.id] = p.phase;
          }
          const ta = gs.stands.find((q) => q.plane === p.id);
          if (ta) prev[p.id + 's'] = ta.ready;
        }
        // לוח הטיסות: הסטטוס של כל שורה תואם לשלב האמיתי של המטוס; ההמראה = מספר הנחיתה + 1, אותה חברה כמו העטיפה
        if (sec % 10 === 0 && ap.flights) {
          const F = ap.flights;
          for (const [kind, OK] of [['arr', ARR_OK], ['dep', DEP_OK]]) for (const r of F[kind]) {
            out.fids.rows++; out.fids.st[r.st] = (out.fids.st[r.st] || 0) + 1;
            const p = ap.planes.find((q) => q.id === r.plane);
            if (p && OK[p.phase] && !OK[p.phase].includes(r.st) && out.fids.bad.length < 6) out.fids.bad.push([kind, r.flight, r.st, p.phase]);
            if (p && p.livery.split(':')[0] !== r.airline && out.fids.bad.length < 6) out.fids.bad.push(['livery', r.flight, r.airline, p.livery]);
            if (!/^\d\d:\d\d$/.test(r.time) || !r.city || !r.he) out.fids.bad.push(['format', JSON.stringify(r).slice(0, 80)]);
          }
          for (const a of F.arr) { const d2 = F.dep.find((x) => x.plane === a.plane); if (d2) { out.fids.pairs++; if (d2.num !== a.num + 1 || d2.airline !== a.airline) out.fids.pairBad.push([a.flight, d2.flight]); } }
        }
        const d = G.sim.debug();
        out.maxVeh = Math.max(out.maxVeh, d.vehicles.length);
        for (const v of d.vehicles) { if (v.state === 'work' || v.state === 'push') out.kinds[v.kind] = (out.kinds[v.kind] || 0) + 1; if (v.flying) out.bagsOnBelt++; }
        if (d.workers.some((w) => w.role === 'marshal' && w.pose === 'wave')) out.marshal++;
        for (const b of G.sim.audit()) if (out.viol.length < 5) out.viol.push(b);
        if (sec % 20 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      const ap = T.state().traffic.transit.airport;
      out.end = { landings: ap.landings, takeoffs: ap.takeoffs, stats: ap.ground.stats };
      return out;
    }, MIN);
    let gap = 0; for (let i = 1; i < rec.moves.length; i++) gap = Math.max(gap, rec.moves[i] - rec.moves[i - 1]);
    ok('השדה ממשיך לעבוד: ≥ 2 נחיתות ו-2 המראות, תנועה כל ≤ 4.2 דק׳', rec.end.landings >= 2 && rec.end.takeoffs >= 2 && gap <= 252, `נחיתות ${rec.end.landings}, המראות ${rec.end.takeoffs}, הפער הגדול ${gap} שנ׳`);
    ok('מטוס יוצא מהעמדה רק כשהסבב שלו גמור (ready)', rec.undockReady.length >= 2 && rec.undockReady.every((u) => u[1] === true), JSON.stringify(rec.undockReady));
    const K = rec.kinds;
    ok('בעבודה על הרחבה: מסוע, רכבת מזוודות, מכלית, קייטרינג, גורר', ['belt', 'train', 'fuel', 'cater', 'push'].every((k) => K[k] > 0), JSON.stringify(K));
    ok('המכוון מנפנף למטוס שנכנס', rec.marshal > 0, String(rec.marshal));
    ok('מזוודות על המסוע, רכבות נכנסו לדלת הכבודה', rec.bagsOnBelt > 0 && rec.end.stats.bagsDown > 20 && rec.end.stats.bagsUp > 20 && rec.end.stats.bagTrainsIn >= 1, JSON.stringify(rec.end.stats));
    const FD = rec.fids;
    ok('לוח הטיסות: שורות מהטיסות האמיתיות, הסטטוס תואם לשלב של המטוס', FD.rows > 40 && FD.bad.length === 0 && ['ontime', 'atgate'].every((k) => FD.st[k] > 0) && (FD.st.gone > 0 || FD.st.dep > 0) && (FD.st.landed > 0 || FD.st.approach > 0), JSON.stringify({ rows: FD.rows, st: FD.st, bad: FD.bad.slice(0, 3) }));
    const term = await page.evaluate(() => { const g = window.__TC3D.api('render').scene().getObjectByName('airport-city'); const t = g && g.userData.airport && g.userData.airport.terminal; return t ? { n: t.flights(), live: t.liveFlights ? t.liveFlights() : -1 } : null; });
    ok('הלוח בתוך הטרמינל (ומסכי השערים) מהטיסות האמיתיות', term && term.live > 0 && term.live === term.n, JSON.stringify(term));
    ok('לוח הטיסות: ההמראה = מספר הנחיתה + 1, אותה חברה', FD.pairs > 0 && FD.pairBad.length === 0, `${FD.pairs} זוגות ${JSON.stringify(FD.pairBad.slice(0, 2))}`);
    ok('0 הפרות: אף כלי לא בתוך מטוס', rec.viol.length === 0, JSON.stringify(rec.viol.slice(0, 2)));
    // תקציב הציור של שירותי הקרקע (המצלמה מעל הרחבה; רחוק — מוסתר)
    const budget = await page.evaluate(() => {
      const T = window.__TC3D, R = T.api('render'), sc = R.scene(), g = sc.getObjectByName('airport-ground'), G = g.userData.ground;
      // הקריאות: כל ערכה עם מופעים = קריאת ציור אחת (בלי צל: castShadow כבוי); המשולשים — כולל הסוגים המנוונים בערכה
      const measure = (cam) => {
        R.setCameraOverride(cam); G.setTestCamera(cam); T.step(1);
        const st = G.stats();
        let calls = 0; g.traverse((o) => { if (o.isMesh && o.visible && o.count > 0) calls += o.castShadow ? 2 : 1; });
        return { calls, tris: st.tris, st };
      };
      const r = { apron: measure({ x: 1890, y: 70, z: 3570, lx: 1880, ly: 0, lz: 3460, fov: 60 }), depot: measure({ x: 1700, y: 35, z: 3520, lx: 1675, ly: 0, lz: 3460, fov: 60 }) };
      G.setTestCamera({ x: 2000, y: 30, z: 1200 }); T.step(1);
      r.far = G.stats();
      G.setTestCamera(null); R.setCameraOverride(null);
      return r;
    });
    ok('תקציב ליד הרחבה: ≤ 7 קריאות, ≤ 75 אלף משולשים', budget.apron.calls <= 7 && budget.apron.tris <= 75000 && budget.depot.calls <= 7 && budget.depot.tris <= 75000, JSON.stringify({ apron: [budget.apron.calls, budget.apron.tris], depot: [budget.depot.calls, budget.depot.tris] }));
    // r10-ramp: ערכה אחת במנות — 14 כלים מפורטים מקרוב, ובמרחק מעט משולשים; והנתונים לא גדולים
    const det = await page.evaluate(() => window.__TC3D.api('render').scene().getObjectByName('airport-ground').userData.ground.detail());
    const all = (o, f) => Object.values(o).every(f);
    ok('13 כלים ועגלה: 1,100–4,000 משולשים מקרוב, עד 850 בינוני, עד 384 רחוק; הנתונים עד 2.8 מ"ב', Object.keys(det.kinds).length === 13 && all(det.kinds, (n) => n >= 1100 && n <= 4000) && all(det.mid, (n) => n <= 850) && all(det.far, (n) => n <= 384) && det.bytes < 2.8e6, JSON.stringify(det));
    ok('שום דגם לא נשמט (המקום בערכות מספיק)', budget.apron.st.dropped === 0, JSON.stringify(budget.apron.st));
    ok('רחוק מהרחבה: שירותי הקרקע מוסתרים', budget.far.visible === false, JSON.stringify(budget.far));
    ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
    // דטרמיניזם
    const runs = [];
    for (let k = 0; k < 2; k++) {
      const { page: pg } = await open('?test&seed=5&tod=10');
      runs.push(await pg.evaluate(() => { const T = window.__TC3D; for (let i = 0; i < 180; i++) T.step(60); return JSON.stringify(T.state().traffic.transit.airport.ground); }));
      await pg.close();
    }
    ok('דטרמיניזם: שתי ריצות של 3 דקות — אותו מצב של שירותי הקרקע', runs[0] === runs[1] && runs[0].length > 50, runs[0] === runs[1] ? `${runs[0].length} תווים` : runs[0].slice(0, 160) + ' ≠ ' + runs[1].slice(0, 160));
  } catch (e) {
    ok('הבדיקה רצה עד הסוף', false, e.message);
  }
  await browser.close();
  await server.close();
}
const fail = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} עברו`);
process.exit(fail ? 1 : 0);

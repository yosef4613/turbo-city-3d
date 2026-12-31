// משחק אוטומטי של סיפורי הצד מההתחלה עד הסוף — בכל דרך (כל שילוב של החלטות), בדפדפן:
//   --listen: בלי דילוג על דיבור — שורה בלי הקלטה היא כתובית לזמן קריאה, והסיפור ממשיך לבד (הדילוג בשאר ההרצות מסתיר תקיעה כזאת)
//   node tests/missions/side_play.mjs [--only=key] [--path=boy,keep] [--dist=<תיקייה>|--no-build] [--shots [--at=70,73]]  (at — צילום גם בשורות האלה, בתוך מבנה)
// ההתחלה: עומדים מול הדמות והיא קוראת. כל שלב: הולכים אל המטרה, F, מחזיקים F. בסוף: הושלם, הסימנים בעולם נבנו,
// ונשארים אחרי שמירה וטעינה. צילומים: $TC3D_SHOTS (ברירת מחדל /tmp/side-shots) — אחד לכל שלב.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../../tools/serve.mjs';
import { slowPlayer, STUCK } from './slow_player.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const arg = (k) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const only = arg('only').split(',').filter(Boolean), PATH = arg('path').split(',').filter(Boolean);
const DIST = path.resolve(arg('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || '/tmp/side-shots'), shots = argv.includes('--shots'), LISTEN = argv.includes('--listen');
if (shots) fs.mkdirSync(SHOTS, { recursive: true });
if (!argv.includes('--no-build') && !arg('dist') && !process.env.TC3D_DIST) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let pass = 0, fail = 0;
const ok = (n, c, i = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + i}`); return c; };

// כל השילובים של ההחלטות בקובץ
const dir = path.join(ROOT, 'data/story/side');
const stories = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return j.stories || [j]; }).filter((s) => !s.off && (!only.length || only.includes(s.id)));
// ההחלטות של שלב: choice, ובתוך מבנה — choice של פעולה או קבוצת pick
const choicesOf = (x) => { if (x.type === 'choice') return [x]; const out = []; for (const a of x.acts || []) { if (a.choice) out.push(a.choice); if (a.pick) { const [k, v] = a.pick.split('='), g = out.find((o) => o.pick === k); if (g) g.options.push({ id: v }); else out.push({ pick: k, options: [{ id: v }] }); } } return out; };
const okPath = () => true;
const paths = (s) => { let out = [[]]; for (const c of s.steps.flatMap(choicesOf)) out = out.flatMap((p) => (c.if && !okPath(c.if, p, s) ? [p] : c.options.map((o) => p.concat(o.id)))); return out; };

const server = await serve(DIST, 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 1120, height: 630 };
try {
  for (const s of stories) for (const choice of PATH.length ? [PATH] : paths(s)) {
    const id = 'ss_' + s.id, T = (n) => `${s.id}[${choice.join(',')}]: ${n}`;
    const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || STUCK.test(m.text())) errors.push(m.text()); }); // קולנוע שנשכח פתוח (player/rescue.js)
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&rq=low&tod=' + (arg('tod') || (s.start.hours ? s.start.hours[0] + 2 : 11)));
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
    await page.addStyleTag({ content: '.mbrief{display:none!important}' });
    await page.evaluate(slowPlayer);
    if (LISTEN) await page.evaluate(() => { const T = window.__TC3D, U = T.api('ui'), f = U.subtitle; window.__heard = []; U.subtitle = (who, text, ms, ...r) => { if (text) window.__heard.push({ t: T.state().tick / 60, who: String(who || ''), text, ms, seen: null }); const q = f.call(U, who, text, ms, ...r); if (text) { const e = document.querySelector('.tcui .subs'); window.__heard.at(-1).seen = !!e && e.textContent.includes(text); } return q; }; });
    const snap = async (name) => { if (!shots) return; await page.setViewportSize(BIG); await page.evaluate(async () => { for (let i = 0; i < 7; i++) { window.__TC3D.step(1); await new Promise((r) => setTimeout(r, 95)); } }); /* המעבר של המצלמה בחדר הוא לפי זמן אמיתי */ await page.screenshot({ path: path.join(SHOTS, `${s.id}_${choice.join('-')}_${name}.jpg`), type: 'jpeg', quality: 72, timeout: 90000 }); await page.setViewportSize(SMALL); };
    // לפתוח את הסיפור (המשימות שלפניו הושלמו), לעמוד 25 מ' מהמקום
    // סיפור שנפתח בדגל כללי ('@g:…', למשל סיפורי הדיג — אחרי כמה תפיסות)
    const flag = typeof s.start.if === 'string' && s.start.if.startsWith('@g:') ? s.start.if.slice(3) : null;
    if (flag) await page.evaluate((f) => window.__TC3D.api('missions').setFlag(f, true), flag);
    const st0 = await page.evaluate(({ id, after }) => {
      const G = window.__TC3D, M = G.api('missions');
      G.step(20);
      if (M.active()) M.abort();
      if (G.api('player').vehicle()) G.api('player').exit();
      M._doneForTest(after);
      G.step(60);
      return M._sides();
    }, { id, after: [...(s.start.after || []), ...[].concat(s.start.if || []).filter((q) => typeof q === 'string' && q.startsWith('@done:')).map((q) => q.slice(6))] });
    ok(T('הסיפור פתוח'), st0.open.includes(id), JSON.stringify(st0.open));
    const hook = await page.evaluate(async (id) => {
      const G = window.__TC3D, M = G.api('missions'), P = G.api('player');
      // במפה מסומנים שני הסיפורים הקרובים לשחקן (sidestories/index.js · OPEN_MAX), אז שואלים אחרי שמתקרבים ולא מהבית
      const find = () => M.available().find((x) => x.id === id) || null, far = !!find(), q = M._sideSpot(id);
      if (!q) return { o: find() };
      P.teleport(q.x + Math.sin(q.h) * 11, q.z - Math.cos(q.h) * 11, q.h + Math.PI);
      const R = G.api('city').rooms && G.api('city').rooms();
      for (let i = 0; i < 40; i++) { G.step(6); await new Promise((r) => setTimeout(r, 15)); }
      return { o: find(), far, q, st: M._sides().hook };
    }, id);
    ok(T('מסומן במפה, ומישהו מחכה שם'), !!hook.o && (!s.start.hook || (hook.st && hook.st.id === id)), JSON.stringify(hook));
    if (s.start.hook && s.start.hook.shout) ok(T('קורא ליוסף'), hook.st && hook.st.shouted);
    await snap('00_hook');
    ok(T('ניגשים — ומתחיל לבד'), await page.evaluate(async ({ id, q }) => {
      const G = window.__TC3D, M = G.api('missions'), P = G.api('player');
      P.teleport(q.x + Math.sin(q.h) * 1.8, q.z - Math.cos(q.h) * 1.8, q.h + Math.PI);
      for (let i = 0; i < 100 && !M.active(); i++) { G.step(6); await new Promise((r) => setTimeout(r, 5)); }
      if (!M.active()) M.start(id, { force: true });
      return !!M.active() && M.active().id === id;
    }, { id, q: hook.q }));
    const log = []; let guard = 0, sn = 50, lastObj = '', lastTalk = '', last = '', stuck = 0, over = false, ci = 0;
    while (guard++ < (LISTEN ? 6000 : 1500)) {
      const r = await page.evaluate(async ({ id, want, shots, at, listen }) => {
        const G = window.__TC3D, M = G.api('missions'), P = G.api('player'), V = G.api('vehicles');
        const a = M.active();
        if (!a || a.id !== id) return { over: true };
        await new Promise((r) => setTimeout(r, 4));
        const RM = G.api('city').rooms && G.api('city').rooms(), q = M._room();
        if (listen && (M._comms.busy() || a.scene || a.intro || (q && q.speaking) || (G.api('npc') && G.api('npc').conversing && G.api('npc').conversing()))) { G.step(20); return { a, wait: true }; }
        if (listen && a.locked) { M.trigger('interact'); G.step(20); return { a, wait: true }; } // נעול ושקט: פעולה שמחכה ללחיצות F (ניפוח הגלגל)
        if (shots && q && q.ask && window.__askSeen !== a.stepId) { window.__askSeen = a.stepId; G.step(30); return { a, ask: true }; } // רגע ההחלטה — מצלמים לפני שבוחרים
        if ((a.type === 'choice' || (q && q.ask)) && !a.intro && want != null) { if (M.trigger('choose', want)) { G.step(30); return { a, chose: want }; } }
        if (q) a.q = q;
        if (a.intro || a.scene || a.locked) { M.trigger('skip'); G.step(20); return { a }; }
        if (q) { // בתוך מבנה: נכנסים בדלת, הולכים אל הפעולה, F
          a.q = q;
          if (q.goto && !q.busy && !q.speaking) { // מקום בגובה בעולם הפתוח (מגדל השעון): קופצים עם הגובה, ואז F או הבחירה
            if (P.vehicle()) { P.exit(); G.step(60); }
            if (Math.hypot(P.position().x - q.goto.x, P.position().z - q.goto.z) > 0.7 || Math.abs(P.position().y - q.goto.y) > 1) { P.teleport(q.goto.x, q.goto.z, P.position().heading, q.goto.y); G.step(10); }
            if (want != null && q.picks.some((x) => x && x.endsWith('=' + want)) && M.trigger('choose', want)) { G.step(10); return { a, chose: want }; }
            M.trigger('interact'); G.step(20); return { a };
          }
          if (q.line && at.includes(q.line.split('.')[1]) && !(window.__snapped = window.__snapped || {})[q.line]) { window.__snapped[q.line] = 1; return { a, line: q.line.split('.')[1] }; }
          if (shots && q.linger && !window.__lng) { window.__lng = 1; return { a, line: 'inger' }; }
          if (q.speaking) { M.trigger('skip'); M.trigger('interact'); G.step(30); return { a }; }
          if (!q.in) { const d = RM && RM.door(q.room, q.door); if (d && RM.state() === 'out') { if (P.vehicle()) P.exit(); G.step(10); if (Math.hypot(P.position().x - d.x, P.position().z - d.z) > 2) P.teleport(d.x, d.z, d.heading); G.step(5); if (RM.state() === 'out') RM.enter(q.room, { door: d.id, force: true }); } G.step(4); await new Promise((r) => setTimeout(r, 60)); return { a }; }
          if (q.over) { RM.exit(q.door); G.step(20); return { a }; }
          if (!q.busy) {
            const i = Math.max(0, q.picks.findIndex((x) => x && x.endsWith('=' + want)));
            if (q.picks[i] && want != null && M.trigger('choose', want)) { G.step(10); return { a, chose: want }; }
            const act = q.ids[i] && RM.actions().find((x) => x.id === q.ids[i]);
            if (act) { RM.walkTo(act.x, act.z, 0, act.storey); G.step(6); RM.run(act.id); }
          }
          G.step(30); return { a };
        }
// r9-trawler: עבודה אמיתית בחלקה (עומדים ליד השלט ועובדים ביד), והפלגה — דרך האירועים (ההפלגה עצמה נבדקת ב-tests/fishing/trawl.mjs)
        if (a.type === 'farm_work') { const F = G.api('farm'), q = a.target && F.plots().slice().sort((x, y) => Math.hypot(x.x - a.target.x, x.z - a.target.z) - Math.hypot(y.x - a.target.x, y.z - a.target.z))[0]; if (q) { if (G.api('player').mode() !== 'foot') G.api('player').exit(); G.api('player').teleport(q.x, q.z, 0); G.step(40); const c = F.plot(q.id); if (c.need === 'sow') F.sow(q.id, 'tomato'); else if (c.need) F.work(q.id, c.need); for (let i = 0; i < 60; i++) { G.step(30); const b = G.api('missions').active(); if (!b || b.type !== 'farm_work' || !F.plot(q.id).op) break; } } return { a }; }
        if (a.type === 'trawl_trip' || a.type === 'trawl_sell') { G.emit(a.type === 'trawl_trip' ? 'fishing:trawl' : 'fishing:trawl-sold', { kg: 400, trips: 1 }); G.step(200); return { a }; }
                if (a.type === 'fish_catch') { for (const [fid, water, spot] of [['FS-LK-01', 'pond', 'north_1'], ['FS-SE-03', 'shore', null], ['FS-SE-05', 'sea', null]]) G.api('fishing').land({ id: fid, name: fid, size: 1, len: 50, kg: 2.5, value: 50, keep: true }, { water, spot }); G.step(60); return { a }; }
        if (a.need === 'foot') { if (P.vehicle()) P.exit(); G.step(50); return { a }; }
        if (a.need === 'vehicle' || a.need === 'role') { const v = a.needVid && V.get(a.needVid); if (v && P.vehicle() && P.vehicle() !== a.needVid) { P.exit(true); G.step(90); } if (v) { P.teleport(v.x + 1.4, v.z, v.heading); G.step(2); P.enter(a.needVid); G.step(120); } else G.step(20); return { a }; }
        if (/עלה לאוטובוס/.test(a.objective)) { const q = a.target; if (P.vehicle()) { P.exit(true); G.step(60); } P.teleport(q.x - 4, q.z, 0); G.step(4); M.trigger('interact'); G.step(300); return { a }; }
        if (a.type === 'drive_to' && /^(קח את הרכב|עלה להגה)/.test(a.objective) && !P.vehicle()) { const v = V.nearest(a.target.x, a.target.z, 8); if (v) { P.teleport(v.x + 2, v.z, 0); G.step(2); P.enter(v.id || v, /^קח/.test(a.objective)); G.step(150); return { a }; } }
        if (/^ss_(bus|escort)$/.test(a.type)) G.step(90); // נסיעה של האוטובוס עצמו
        if (a.target && Math.abs(a.target.x) + Math.abs(a.target.z) > 20) { const p = P.position(); if (Math.hypot(p.x - a.target.x, p.z - a.target.z) > 1) P.teleport(a.target.x, a.target.z, p.heading); G.step(6); }
        if (a.type === 'ss_fly') { M.trigger('ss-go'); G.step(60); return { a }; }
        if (a.type === 'sky_fly') { const K = G.api('sky'); await K.load(); if (!K.busy()) { P.teleport(1632, 220, 0); G.step(4); M.trigger('interact'); G.step(20); } if (!K.busy()) return { a }; for (let i = 0; i < 90 && K.state() && K.state().agl < 75; i++) { G.input.hold('handbrake'); G.engine.loop.step(60, false); } G.input.clear(); G.step(4); K.abort(); G.step(30); return { a }; } // עולים בכדור (r9-sky)
        if (/^ss_(room|hold|paint)$/.test(a.type)) M.trigger('ss-go'); // שלבים של act_side_b.js
        if (a.type === 'ss_page' && /^החזק F/.test(a.objective)) { G.input.hold('action'); G.step(260); G.input.clear(); return { a }; } // מחזיקים F עד הסוף, כמו שחקן (הצידנית ב"התרופה מהאוויר")
        if (listen && M._comms.busy()) { G.step(20); return { a, wait: true }; } // השורה התחילה עכשיו: F היה מדלג עליה
        M.trigger('interact'); G.step(20);
        if (M.active() && M.active().type === 'talk') M.trigger('skip');
        return { a };
      }, { id, want: choice[ci], shots, listen: LISTEN, at: arg('at').split(',').filter(Boolean) });
      if (r.over) { over = true; break; }
      if (r.ask) { await snap(String(++sn).padStart(2, '0') + 'q_' + r.a.stepId.split('.')[1]); continue; }
      if (r.line) { await snap('L' + r.line); continue; }
      if (r.chose) { ci++; log.push('» ' + r.chose); }
      const k = r.a.stepId + '|' + r.a.objective;
      if (r.a.stepId !== last) { last = r.a.stepId; log.push(`${r.a.stepId.split('.')[1]} ${r.a.objective}`); await snap(String(log.length).padStart(2, '0') + '_' + last.split('.')[1]); }
      if (shots && r.a.q && r.a.q.in && !r.a.q.over && k !== lastObj) { lastObj = k; await page.evaluate(() => window.__TC3D.step(14)); await snap(String(++sn).padStart(2, '0') + 'r_' + last.split('.')[1]); }
      if (shots && r.a.q && r.a.q.speaking && k !== lastTalk) { lastTalk = k; await snap(String(++sn).padStart(2, '0') + 't_' + last.split('.')[1]); }
      if (k === stuck.k) { if (++stuck.n > (r.wait ? 420 : 160)) break; /* שורות: עד 140 שנ׳ באותו שלב */ } else stuck = { k, n: 0 };
    }
    ok(T('עד הסוף'), over && await page.evaluate((id) => window.__TC3D.api('missions').isDone(id), id), log.slice(-3).join(' | ') + ' · ' + JSON.stringify(await page.evaluate(() => window.__TC3D.api('missions').active())));
    console.log('   ' + log.join('\n   '));
    if (LISTEN) { // כל שורה נראתה, מספיק זמן לקרוא, ובלי שתיקה ארוכה אחריה באמצע שיחה
      const H = (await page.evaluate(() => window.__heard)).filter((x, i, a) => !i || a[i - 1].text !== x.text) /* שיחת טלפון נרשמת פעמיים: כתובית וכרטיס */, idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/index.json'), 'utf8')), byText = new Map();
      const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.id === 'string' && o.char && typeof o.text === 'string') byText.set(o.text, o.id); for (const k of Object.keys(o)) walk(o[k]); }; walk(s);
      const mine = H.filter((x) => byText.has(x.text) && !idx[byText.get(x.text)]), short = mine.filter((x) => { const n = H[H.indexOf(x) + 1]; return n && n.t - x.t < Math.min(2.1, x.text.length * 0.05); });
      ok(T(`שורות בלי הקלטה כתובות על המסך (${mine.length})`), mine.length > 3 && mine.every((x) => x.seen && x.ms >= 2000), JSON.stringify(mine.filter((x) => !x.seen || !(x.ms >= 2000)).slice(0, 3)));
      ok(T('יש זמן לקרוא כל שורה'), !short.length, JSON.stringify(short.slice(0, 3).map((x) => H.slice(Math.max(0, H.indexOf(x) - 1), H.indexOf(x) + 4).map((y) => [+y.t.toFixed(2), y.who, y.text.slice(0, 40)]))));
    }
    // הסימנים בעולם: כל מה שצריך לעמוד — עומד, ואחרי שמירה וטעינה גם
    const marks = async () => page.evaluate(async (id) => {
      const G = window.__TC3D, M = G.api('missions'), P = G.api('player'), out = [];
      for (const w of M._sides().world.filter((x) => x.story === id && x.want)) {
        if (w.room) { // סימן בתוך מבנה: נכנסים
          const RM = G.api('city').rooms(), d = RM.door(w.room);
          if (RM.building() !== w.room) { if (RM.inside()) RM.exit(); G.step(4); await new Promise((r) => setTimeout(r, 250)); P.teleport(d.x, d.z, d.heading); G.step(4); await RM.enter(w.room, { force: true }); }
          for (let i = 0; i < 40; i++) { G.step(3); await new Promise((r) => setTimeout(r, 25)); if (M._sides().world.find((y) => y.key === w.key).on) break; }
          out.push({ key: w.key, on: M._sides().world.find((y) => y.key === w.key).on });
          if (w.at) RM.walkTo(w.at[0] + Math.sin(w.at[2] || 0) * 1.9, w.at[1] - Math.cos(w.at[2] || 0) * 1.9, (w.at[2] || 0) + Math.PI, w.storey);
          continue;
        }
        { const RM = G.api('city').rooms && G.api('city').rooms(); if (RM && RM.inside()) { RM.exit(); G.step(4); await new Promise((r) => setTimeout(r, 250)); } }
        const q = M._sideMark(w.key);
        if (q) P.teleport(q.x + 6, q.z + 6, 0);
        for (let i = 0; i < 160; i++) { /* עד 16 שנ׳: מי שנשאר ליד סוף הסיפור הולך למקומו ברגל */ G.step(6); await new Promise((r) => setTimeout(r, 8)); const x = M._sides().world.find((y) => y.key === w.key); if (x.on || x.dead) break; }
        const x = M._sides().world.find((y) => y.key === w.key);
        out.push({ key: w.key, on: x.on, dead: x.dead });
      }
      return out;
    }, id);
    const m1 = await marks();
    ok(T(`הסימן בעולם (${m1.length})`), m1.length > 0 && m1.every((x) => x.on), JSON.stringify(m1));
    await page.evaluate(() => { const G = window.__TC3D; G.step(30); }); await snap('99_mark');
    const m2 = await page.evaluate(() => { const c = window.__TC3D.api('core'); const s = c.exportSave ? c.exportSave() : null; return s ? (c.importSave(s), true) : (c.save('manual'), c.load('manual'), true); }).then(marks, (e) => [{ err: e.message }]);
    ok(T('גם אחרי שמירה וטעינה'), m2.length === m1.length && m2.every((x) => x.on), JSON.stringify(m2));
    if (JSON.stringify(s.world || []).includes('"later"')) { // מה שמשתנה רק ביום שאחרי (התשובה במכתב)
      const now = m1.map((x) => x.key).join(); await page.evaluate((id) => window.__TC3D.api('missions')._sideLater(id), id); const m3 = await marks();
      ok(T(`ולמחרת (${m3.length})`), m3.length > 0 && m3.every((x) => x.on), JSON.stringify({ now, m3 })); await snap('99_later');
    }
    ok(T('בלי שגיאות'), !errors.length, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} finally { await browser.close(); server.close && server.close(); }
console.log(`side_play: ${pass} עברו, ${fail} נכשלו`);
process.exit(fail ? 1 : 0);

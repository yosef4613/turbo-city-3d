#!/usr/bin/env node
// משימות המוסך g2–g5 במקשים אמיתיים (השחקן האנושי): מתחילתן ועד סופן, בלי כישלון ובלי שגיאות, עם שמירה וטעינה באמצע,
// יציאה מהרכב, רכב שנהרס ו"נסה שוב"; השלב של המוסך נפתח במשימה עצמה, ומי שכבר קנה אותו — מקבל את המחיר בחזרה.
//   node tests/missions/garage_missions.mjs [--no-build] [--only=g3] [--deep] [--shots=dir]     (--deep: שמירה וטעינה בכל שלב; בלי יציאה מהרכב ורכב נהרס)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './world_node.mjs';
import { openGame } from './human/human.mjs';

const has = (k) => process.argv.includes('--' + k), arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null;
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!has('no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status !== 0) process.exit(1); }
let bad = 0; const ok = (name, c, info = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

// ---- הנתונים: השורות המוקלטות כלשונן, מזהים בלי כפילות, כל סוגי השלבים קיימים ----
{
  const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_growth.json'), 'utf8')), Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/voices/QUEUE.json'), 'utf8')), rec = new Map((Q.lines || Q.queue || Q).map((l) => [l.key, l.text])), seen = new Map(); let wrong = [], dup = [];
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.id === 'string' && typeof o.text === 'string' && o.char) { if (rec.has(o.id) && rec.get(o.id) !== o.text) wrong.push(o.id); if (seen.has(o.id) && seen.get(o.id) !== o.text) dup.push(o.id); seen.set(o.id, o.text); } for (const v of Object.values(o)) walk(v); };
  walk(J.missions); const need = []; for (const [g, n] of [['g2', 10], ['g3', 6], ['g4', 11], ['g5', 6]]) for (let i = 1; i <= n; i++) need.push(`${g}.${String(i).padStart(2, '0')}`); need.push('m15.13', 'm20.18', 'm20.19', 'm20.20');
  ok('כל השורות המוקלטות נמצאות, באותו טקסט', !wrong.length && need.every((k) => seen.has(k)), [...wrong, ...need.filter((k) => !seen.has(k))].join(',')); ok('אין מזהה כפול', !dup.length, dup.join(','));
  ok('בכל משימה יש שלב בנייה, והתנאי start.growth לא בנתונים', J.missions.every((m) => m.steps.some((s) => s.type === 'grow' && s.stage === m.stage) && !m.start.growth));
}

const h = await openGame({ dist: DIST, quiet: !has('log'), shots: arg('shots'), params: '&nosave' });
const NEED = { g2: 'm11', g3: 'm16', g4: 'm21', g5: 'm31' }, only = arg('only'), deep = has('deep'), T0 = Date.now(); let at = 1;
const M = (fn, a) => h.ev(fn, a);
const reload = async () => { await h.save(); await h.load(); await h.step(40); };
const resume = async (id) => { await M((id) => { const A = window.__TC3D.api('missions'); if (!A.active()) A.start(id, { force: true }); }, id); await h.step(20); };
try {
  for (const id of ['g2', 'g3', 'g4', 'g5']) {
    if (only && only !== id) continue;
    for (; at < +NEED[id].slice(1); at++) await M((k) => { const A = window.__TC3D.api('missions'); if (!A.isDone(k)) { A.start(k, { force: true }); window.__H.step(3); A.complete(); window.__H.step(3); } }, 'm' + String(at).padStart(2, '0'));
    if (only) await M((n) => { const G = window.__TC3D.api('growth'), A = window.__TC3D.api('missions'); if (n > 2) { G.story(n - 1, 1); for (let k = 2; k < n; k++) { A.start('g' + k, { force: true }); A.complete(); } } window.__H.step(30); }, +id[1]);
    for (let k = 0; k < 300 && (await M(() => window.__TC3D.state().missions.comms)); k++) await M(() => { for (let i = 0; i < 6; i++) { window.__H.tap('action', 2); window.__H.step(30); } });
    await M(() => { window.__TC3D.api('player').teleport(1405, 2179.5, 1.4); window.__TC3D.api('police').clear?.('t'); window.__H.step(30); });
    const n = +id[1], seen = new Set(), did = {}; const st0 = await M(() => window.__TC3D.api('growth').stage());
    const r = await h.play(id, { force: true, maxFails: 3, onStep: async (h, s, k) => {
      const a = s.a; if (!a) return false; const step = a.stepId, ph = a.phase || '';
      // המתקן של האולם (הבעלים, 30.12): עד שמרכיבים אותו ב-g2.s8 התא ריק — בלי עמודים, בלי רכב ובלי קיר שקוף
      if (id === 'g2') { const L = await M(() => { const G = window.__TC3D.api('growth'); return G.stage() >= 2 && G.liftSlot(); }); if (L) { did.lift = (did.lift || 0) + 1; if (L.shown || L.solid) did.liftBad = step + ' ' + JSON.stringify(L); } }
      // שמירה וטעינה: בכל שלב (--deep), או בשני שלבים אופייניים
      const pts = { g2: ['g2.s6|run', 'g2.s7|drive'], g3: ['g3.s4|unload', 'g3.s5|tow'], g4: ['g4.s4|roll'], g5: ['g5.s4|drive'] }[id];
      const key = step + '|' + ph; if (!seen.has(key) && !a.intro && (deep || pts.includes(key)) && !a.need) { seen.add(key); if (deep) seen.add(step); await reload(); await resume(id); did.load = (did.load || 0) + 1; return true; }
      // טעויות: יוצאים מהרכב באמצע הנסיעה; הרכב המוביל נהרס
      if (key === 'g3.s4|drive' && !did.exit && !a.need && s.vid) { did.exit = true; await h.exitCar(); await h.step(60); return true; }
      // המשאית נהרסת באמת: הנזק שלה מלא, והאירוע יוצא — השלב עצמו צריך להיכשל, ו"נסה שוב" מחזיר משאית שלמה
      if (key === 'g4.s4|stop' && !a.need && !did.wreck) { did.wreck = true; did.why = await M(() => { const T = window.__TC3D, g = T.api('vehicles'), get = g.get, o0 = T.state().player, v = T.api('player').vehicle() || (g.list().filter((q) => q.type === 'truck' && q.driver !== 'ai').sort((x, y) => Math.hypot(x.x - o0.x, x.z - o0.z) - Math.hypot(y.x - o0.x, y.z - o0.z))[0] || {}).id; let n = 0; g.get = (id) => { const o = get.call(g, id); return o && id === v && n < 60 ? (n++, { ...o, damage: 1 }) : o; }; for (let i = 0; i < 90 && T.api('missions').active(); i++) window.__H.step(1); g.get = get; return T.api('missions').active() ? 'לא נכשלה' : 'נכשלה'; }); return true; }
      return false;
    } });
    const st = await M(() => ({ stage: window.__TC3D.api('growth').stage(), ctl: window.__TC3D.api('player').controlEnabled(), cam: window.__TC3D.api('player').cameraMode(), hud: document.querySelector('.tcui').dataset.hud || '', scale: (window.__TC3D.api('render').scene().getObjectByName('growth') || { scale: { y: 1 } }).scale.y }));
    ok(`${id}: מתחילתה עד סופה`, r.ok, `${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, '0')} · שורות ${r.lines} · ${r.why || ''} ${r.fails.join(',')}`);
    ok(`${id}: השלב נפתח במשימה (${st0}→${st.stage}), והשליטה, המצלמה והמסך חזרו`, st.stage >= n && st.ctl && st.cam !== 'cut' && st.hud !== 'cine' && Math.abs(st.scale - 1) < 1e-6, JSON.stringify(st));
    if (id === 'g2') { const L = await M(() => { window.__H.step(30); return window.__TC3D.api('growth').liftSlot(); }); ok('g2: עד ההרכבה התא של המתקן ריק, ואחרי המשימה עומד בו מתקן אחד', did.lift > 0 && !did.liftBad && L && L.shown && L.solid && !L.held, `${did.lift} דגימות · ${did.liftBad || 'נקי'} · ${JSON.stringify(L)}`); }
    if (id === 'g4' && !deep) ok('g4: משאית שנהרסה — המשימה נכשלת, ו"נסה שוב" מחזיר לשיירה', did.why === 'נכשלה' && r.ok, String(did.why));
    if (id === 'g3' && !deep) ok('g3: יציאה מהרכב באמצע הדרך — חוזרים אליו וממשיכים', did.exit && r.ok);
    ok(`${id}: שמירה וטעינה (${did.load || 0}) — ממשיכים מאותו שלב`, did.load && r.ok);
    console.log('   רגעים מתים:', (r.dead || []).join('; ') || 'אין', '· הערות:', r.notes.join('; ') || 'אין', `· ${Math.round((Date.now() - T0) / 1000)} שנ׳`);
  }
  // מי שכבר קנה את השלב לבד: אין בנייה, והכסף חוזר פעם אחת
  if (!only) {
    const f = await M(() => { const T = window.__TC3D, A = T.api('missions'), E = T.api('economy'); A.setFlag('growth_story_3', false); const m0 = E.money(); A.start('g3', { force: true, from: 0 }); for (let i = 0; i < 900 && A.active() && A.active().stepId === 'g3.s1'; i++) window.__H.step(1); const m1 = E.money(); A.start('g3', { force: true, from: 0 }); for (let i = 0; i < 900 && A.active() && A.active().stepId === 'g3.s1'; i++) window.__H.step(1); const m2 = E.money(), price = T.api('growth').stages()[2].price; A.abort(); return { back: m1 - m0, again: m2 - m1, price }; });
    ok('מי שכבר קנה את השלב מקבל את המחיר בחזרה, פעם אחת', f.back >= f.price && f.again < f.price, JSON.stringify(f));
  }
  const errs = await M(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ').slice(0, 400)));
  ok('אין שגיאות', !errs.length && !h.errors.length, [...errs, ...h.errors.slice(0, 3)].join(' | '));
} catch (e) { ok('הבדיקה רצה', false, String(e && e.stack).slice(0, 600)); }
console.log(`${bad ? '✗ ' + bad + ' נכשלו' : '✓ הכול עבר'} · ${Math.round((Date.now() - T0) / 1000)} שנ׳`);
await h.close(); process.exit(bad ? 1 : 0);

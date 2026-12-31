#!/usr/bin/env node
// "שומר האור" (r9-keeper) — משחק את כל הלילה מההתחלה ועד הסוף, במקשים אמיתיים: עומד ליד המקום, רואה את ההנחיה, F, וכפתורי החידה.
//   node tests/city/keeper.mjs [dist] [--mode easy|medium|hard] [--from 1] [--to 5] [--shots תיקייה] [--save] [--clean]
//   ‎--from n — מתחיל מקומה n (מה שלפניה מסומן כפתור); ‎0 — המערה הסודית, אחרי עשרה צדפים · ‎--save — שמירה וטעינה אמיתיות בכל קומה · ‎--clean — יוצאים באמצע ובודקים שהעולם כמו קודם · ‎--finish — אחרי קומה 5: המערה, ההדלקה, הסיום והפרסים
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
import { PLAY } from './keeper_play.mjs'; import { toDeck } from './keeper_play/p5.mjs'; import after from './keeper_play/after.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, has = (k) => av.includes('--' + k);
const DIST = av[0] && !av[0].startsWith('--') ? path.resolve(av[0]) : process.env.TC3D_DIST || path.join(ROOT, 'dist'), mode = opt('mode', 'medium'), from = +opt('from', 1), to = +opt('to', 5), SH = opt('shots'); if (SH) fs.mkdirSync(SH, { recursive: true });
let bad = 0; const ok = (n, c, d = '') => { if (!c) { bad++; if (n !== 'ריצה' && !has('all')) { console.log('✗ ' + n + ' — ' + d); throw new Error('נעצר בכישלון הראשון'); } } console.log(`${c ? '✓' : '✗'} ${n}${d ? ' — ' + d : ''}`); return !!c; }, errs = [];
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(120000);
page.on('pageerror', (e) => errs.push(e.stack.slice(0, 500))); page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /שומר האור|חדרים:/.test(t)) errs.push(t.slice(0, 500)); });
await page.goto(server.url + '?test&keys&nosave&nomenu&rstill&quality=low&rq=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
await page.evaluate(() => {
  const T = window.__TC3D, C = T.api('city'), M = T.api('missions'), k = C.keeper(); window.K = {};
  K.lock0 = ''; const f = M.isDone; M.isDone = (id) => id === 'm30' || f(id); M.setFlag('lighthouse_lit', true);
  const real = (ms) => new Promise((r) => setTimeout(r, ms));
  K.pump = async (n = 10, ms = 12) => { for (let i = 0; i < n; i++) { T.simOnly(2); await real(ms); } };
  K.until = async (fn, sec = 25) => { const t = Date.now(); while (Date.now() - t < sec * 1000) { T.simOnly(2); await real(8); if (fn()) return true; } return false; };
  K.key = (c) => { for (const e of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(e, { code: c, key: c, bubbles: true, cancelable: true })); };
  K.run = () => k.run(); K.G = () => k.run() && k.run().G; K.state = () => K.G() && JSON.parse(JSON.stringify(K.G().S));
  K.idle = () => K.until(() => { const G = K.G(); return !G || (!G.busy && !G.ui.open && !k.run().scene()); }, 15);
  // ליד מקום: מעמידים את יוסף, מחכים להנחיה, ולוחצים F
  K.use = async (id) => {
    await K.idle(); const G = K.G(), r = k.run(), c = G.C(G.S.lv), s = G.spots().find((q) => q.id === id && (!q.when || q.when(c))); if (!s) return 'אין מקום ' + id;
    const inn = C.rooms().inside(); if (inn) { const h = s.stand || s.at; C.rooms().walkTo(h[0], h[1], h[2] ?? 0, s.storey); } else { T.api('player').teleport(s.at[0], s.at[1], Math.PI * 1.5); }
    await K.pump(6); const seen = await K.until(() => { const e = document.querySelector('.actprompt'); return inn ? C.rooms().near() === id : e && e.textContent.includes(G.val(s.text)); }, 4); if (!seen) return `אין הנחיה ליד ${id} (${inn ? C.rooms().near() : (document.querySelector('.actprompt') || {}).textContent})`;
    K.key('KeyF'); await K.pump(3); void r; return true;
  };
  K.sel = (sel) => { const L = [...document.querySelectorAll('.kpr-box ' + sel + ', .kpr-ops ' + sel)].filter((b) => !b.disabled && b.getClientRects().length); return L[0]; };
  // כפתור: בוחרים במקלדת (F על הכפתור הנבחר) — אותו מסלול כמו השחקן
  K.click = async (sel, n = 1) => { for (let i = 0; i < n; i++) { const ready = await K.until(() => K.sel(sel), 8); if (!ready) return 'אין כפתור ' + sel; const b = K.sel(sel); for (const q of document.querySelectorAll('.kpr .sel')) q.classList.remove('sel'); b.classList.add('sel'); K.key('KeyF'); await K.pump(1); } return true; };
  K.close = async () => { if (!(await K.until(() => K.G().ui.open, 3))) return false; K.key('Escape'); await K.pump(4); return !K.G().ui.open; };
  K.dialogs = async (sec = 6) => { let n = 0; for (;;) { const got = await K.until(() => K.sel('button[data-v]'), n ? 2.5 : sec); if (!got) return n; K.key('KeyF'); n++; await K.pump(6); } };
  K.solved = (id) => K.until(() => K.G() && K.G().S.solved[id], 8);
});
const ev = (fn, a) => page.evaluate(fn, a), shot = async (n) => { if (!SH) return; await ev(() => { const T = window.__TC3D; T.stepOnly(4); T.render(); }); await page.screenshot({ path: path.join(SH, n + '.jpg'), type: 'jpeg', quality: 82 }); };
const h = { ev, shot, ok, mode, page, use: (id) => ev((i) => K.use(i), id).then((r) => (r === true ? true : ok('F ליד ' + id, false, String(r)))), click: (s, n) => ev(([a, b]) => K.click(a, b), [s, n || 1]).then((r) => (r === true ? true : ok('כפתור ' + s, false, String(r)))), close: () => ev(() => K.close()), dialogs: () => ev(() => K.dialogs()), idle: () => ev(() => K.idle()), pump: (n) => ev((q) => K.pump(q), n || 10), solved: async (id) => ok('נפתר: ' + id, await ev((i) => K.solved(i), id)), S: () => ev(() => K.state()), until: (f, sec) => ev(([s, q]) => K.until(new Function('return ' + s), q), [f, sec || 20]), has: async (i) => ok('בתיק: ' + i, (await h.S()).inv.includes(i)) };
const world = () => ev(() => { const T = window.__TC3D; let n = 0, all = 0; T.api('render').scene().traverse((o) => { all++; if (/keeper/.test(o.name)) n++; }); const p = T.api('player').position(); return { lit: T.api('missions').flag('lighthouse_lit'), wx: T.api('render').weather(), day: T.state ? T.state().day : 0, clock: T.api('core').time ? T.api('core').time() : 0, left: n, dom: document.querySelectorAll('.kpr').length, ctl: T.api('player').controlEnabled(), x: Math.round(p.x), z: Math.round(p.z), room: T.api('city').rooms().state(), all }; });
try {
  await ev(() => window.__TC3D.stepOnly(30)); const w0 = await world();
  const seed = from > 1 ? await ev(([f, m]) => { const k = window.__TC3D.api('city').keeper(); return [f, m, !!k]; }, [from, mode]) : null; void seed;
  const start = (o) => ev(async (q) => { const k = window.__TC3D.api('city').keeper(); let done = null; k.start(q).then((r) => { done = r; }); await K.until(() => done !== null, 60); return done; }, o);
  ok('מתחילים', (await start({ mode, fresh: true })) === true); await shot('l1_start');
  // המערה (--from 0): כל הקומות 1–5 פתורות, עם עשרה צדפים; קומה שעוד לא קיימת ב-LEVELS רק משלימה צדפים
  if (from === 0) await ev(async () => { const G = K.G(); for (let n = 1; n < 6; n++) if (G.LEVELS[n]) { for (const p of Object.values(G.LEVELS[n].puzzles)) { G.S.solved[p.id] = 1; if (p.kind === 'bonus') G.S.gold.push(p.id); } G.S.seen[n] = 1; } while (G.S.gold.length < 10) G.S.gold.push('test' + G.S.gold.length); G.C(1).sync(); await K.pump(10); });
  if (from > 1) await ev(async ([f]) => { const G = K.G(); for (let n = 1; n < f; n++) if (G.LEVELS[n]) for (const p of Object.values(G.LEVELS[n].puzzles)) { G.S.solved[p.id] = 1; if (p.kind === 'bonus') G.S.gold.push(p.id); } for (let n = 1; n < f; n++) G.S.seen[n] = 1; await K.run().go(f); await K.pump(20); }, [from]);
  for (let n = from; n <= to; n++) {
    if (!PLAY[n]) { ok('אין מהלך לקומה ' + n, false); continue; } console.log('── קומה ' + n);
    if (n > from && n > 0) { await h.idle(); await ev((q) => K.run().go(q), n); await h.pump(40); } if (n) ok('בקומה ' + n, (await h.S()).lv === n);
    await PLAY[n](h); await h.dialogs(); const s = await h.S(); ok(`קומה ${n}: כל החידות`, await ev((q) => Object.values(K.G().LEVELS[q].puzzles).every((p) => K.G().S.solved[p.id]), n), `צדפים ${s.gold.length}`);
    if (n === 5 && (has('save') || has('clean'))) await toDeck(h); // קומה 5: השמירה והיציאה קורות כשעומדים על המרפסת
    if (has('save')) { // שמירה באמצע, טעינה, וממשיכים מאותה קומה
      const r = await ev(async () => { const T = window.__TC3D; T.save('kt'); T.load('kt'); await K.pump(20); const k = T.api('city').keeper(); return { active: k.active(), st: { saved: !!(k.mem().S && !k.mem().S.done) }, dark: T.api('missions').flag('lighthouse_lit'), wx: T.api('render').weather() }; }); ok('טעינה: העולם רגיל, והלילה מחכה בתפריט', !r.active && r.st.saved && r.dark && r.wx !== 'storm', JSON.stringify(r));
      ok('ממשיכים', (await start({})) === true); await h.pump(20); const q = await h.S(); ok('אותה קומה ואותן חידות', q.lv === n && Object.keys(q.solved).length === Object.keys(s.solved).length, `${q.lv}`);
    }
  }
  if (has('clean')) { await h.idle(); if (to === 5 && has('save')) await toDeck(h); await ev(() => window.__TC3D.api('city').keeper().stop()); await h.pump(60); const w1 = await world(); ok('אחרי היציאה: בלי שאריות, מזג אוויר, מקום ודגל כמו קודם', w1.left === 0 && w1.dom === 0 && w1.ctl && w1.lit === w0.lit && w1.wx === w0.wx && Math.hypot(w1.x - w0.x, w1.z - w0.z) < 3 && w1.room === 'out', JSON.stringify([w0, w1])); }
  if (has('finish')) await after(h, w0, world);
} catch (e) { ok('ריצה', false, e.message.slice(0, 600)); await shot('fail'); }
ok('0 שגיאות', !errs.length, errs.slice(0, 4).join(' | ')); await browser.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);

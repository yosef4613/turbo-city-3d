#!/usr/bin/env node
// מוזיאון המדע בתוך המשחק: כל תשע התצוגות עד התגלית (במקשים, דרך לוח ההפעלה), החלקים באמת זזים, חותמת לכל אחת, פרס, הליכה סביב כל העיגול, שמירה.
//   TC3D_DIST=<בנייה> node tests/city/rooms_museum_play.mjs [--shots <תיקייה>] [--only levers,gears] 
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : ''; }, SHOTS = arg('--shots'), only = arg('--only');
let fails = 0; const ok = (n, c, i = '') => { if (!c) fails++; console.log(`${c ? '✔' : '✘'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); };
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 640, height: 360 }, deviceScaleFactor: 1 }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /חדרים|\[rooms\]|תצוגה|דף —/.test(m.text())) errs.push(m.text().slice(0, 300)); });
const ev = (f, a) => page.evaluate(f, a), shot = async (n) => { if (SHOTS) { await ev(() => { const T = window.__TC3D; T.stepOnly(2); T.render(); }); await page.waitForTimeout(260); await page.screenshot({ path: path.join(SHOTS, 'play_' + n + '.jpg'), type: 'jpeg', quality: 82 }); } };
try {
  await page.goto(server.url + '?test&nosave&nomenu&rstill&quality=low&tod=12'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  await ev(() => {
    const T = window.__TC3D, RM = T.api('city').rooms(), H = (window.__H = { ev: [], RM }); H.R = () => RM.R(); H.s = (n) => { for (; n > 0; n -= 30) T.stepOnly(Math.min(30, n)); }; H.tap = (a) => { T.input.tap(a); H.s(2); };
    H.go = (id) => { const a = RM.actions().find((q) => q.id === id); RM.walkTo(a.x, a.z, 0, 0); H.s(3); return RM.near(); };
    H.open = (id) => { const n = H.go(id); H.tap('action'); H.s(75); return n; };
    H.press = (op) => { const P = H.R().panel; if (!P) return false; const k = P.ops.findIndex((o) => o.op === op); for (let i = 0; i < 9 && P.sel !== k; i++) H.tap('left'); H.tap('action'); return P.sel === k; };
  });
  ok('נכנסים', await ev(() => window.__H.RM.enter('museum', { force: true })), await ev(() => window.__H.RM.stats().enterMs) + ' ms');
  await ev(() => { const H = window.__H; H.R().ctx.on('rooms:action', (e) => { if (e.id) H.ev.push(e.id); }); H.s(5); });

  // ---------- כל תצוגה: פותחים ב-F, לוחצים על הכפתורים, ומחכים לתגלית. parts — חלקים שחייבים לזוז ----------
  const PLAY = {
    levers: [['toCrate', 1], ...Array(8).fill(['toCrate', 0.2]), [null, 6]], gears: [['crank', 1], ['crank', 1], ['crank', 1], ['crank', 1.5]], electric: [['main', 1], ['bulb', 1], ['mode', 1], ['bulb', 1]], water: [['faster', 1], ['cork', 7]], bridges: [['add', 0.5], ['add', 0.5], ['add', 0.5], ['add', 1]], engine: Array(8).fill(['step', 0.9]), light: [['red', 0.5], ['green', 0.8]],
    workshop: [['right', 0.1], ['place', 0.4], ['right', 0.1], ['place', 0.4], ['right', 0.1], ['right', 0.1], ['place', 0.4], ['right', 0.1], ['right', 0.1], ['right', 0.1], ['place', 0.8]], planets: [['next', 0.5], ['prev', 1]],
  };
  const PARTS = { levers: ['lv_beam', 'lv_ful'], gears: ['g0', 'g5'], electric: ['e_main', 'e_b0'], water: ['w20', 'w_cork', 'w_pad'], bridges: ['b_b6', 'b_a6', 'b_tb', 'b_lb0'], engine: ['n_pis', 'n_crank', 'n_rod'], light: ['l_ered', 'l_b0'], workshop: ['t3', 't8'], planets: ['p0', 'p3', 'p_h7'] };
  for (const id of Object.keys(PLAY)) {
    if (only && !only.split(',').includes(id)) continue;
    const a = await ev(({ id, parts }) => { const H = window.__H; H.ev.length = 0; const near = H.open(id), R = H.R(); H.moved = new Set(); H.before = Object.fromEntries(parts.map((p) => [p, R.rig.read(p)])); return { near, panel: !!R.panel && !!document.querySelector(`[data-museum-panel="${id}"]`), locked: !!R.locked }; }, { id, parts: PARTS[id] });
    await shot(id + '_0'); const N = PLAY[id].length;
    for (let i = 0; i < N; i += 4) await ev((L) => { const H = window.__H; for (const [op, sec] of L) { if (op && !H.press(op)) H.bad = op; H.s(Math.round(sec * 60)); for (const p in H.before) if (JSON.stringify(H.before[p]) !== JSON.stringify(H.R().rig.read(p))) H.moved.add(p); } }, PLAY[id].slice(i, i + 4));
    const b = await ev(({ id, parts }) => { const H = window.__H, R = H.R(); return { still: parts.filter((p) => !H.moved.has(p)), stamp: !!R.museum.stamps[id], ev: H.ev.slice(), bad: H.bad || null, msg: (document.querySelector('.mzp .m.on') || {}).textContent || '', st: document.querySelector('.mzp .s').textContent }; }, { id, parts: PARTS[id] });
    ok(id + ': F פותח את הלוח', a.near === id && a.panel && a.locked, a); ok(id + ': התגלית, חותמת אחת ואירוע', b.stamp && b.ev.filter((e) => e === 'found_' + id).length === 1 && !b.bad && b.msg.includes('גילית'), b); ok(id + ': החלקים זזים בעולם', !b.still.length, b.still.join(', ') || PARTS[id].join(', ')); await shot(id + '_1');
    ok(id + ': E משחרר', await ev(() => { const H = window.__H; H.tap('use'); H.s(40); const R = H.R(); return !R.panel && !R.locked && !R.mview; }));
  }
  if (!only) {
    let r = await ev(() => { const H = window.__H; H.ev.length = 0; const T = window.__TC3D, m0 = T.api('economy').money(); const n = H.go('prize'); H.tap('action'); H.s(130); const sh = !!H.R()._sheet; H.tap('action'); H.s(5); return { n, sh, closed: !H.R()._sheet, ev: H.ev.slice(), won: T.api('economy').money() - m0 }; }); ok('כל החותמות → פרס, תעודה וכסף', r.n === 'prize' && r.sh && r.closed && r.ev.includes('prize') && r.won === 250, r);
    r = await ev(() => { const H = window.__H, o = {}; for (const id of ['map', 'card']) { const n = H.go(id); H.tap('action'); H.s(20); o[id] = n === id && !!H.R()._sheet; H.tap('action'); H.s(5); } H.go('ticket'); H.tap('action'); H.s(5); H.go('sit'); H.tap('action'); H.s(90); o.sit = H.R().st.seated; H.tap('action'); H.s(50); o.up = !H.R().st.seated && !H.R().mview; return o; }); ok('מפה, כרטיס, קופאי, ישיבה מתחת לשמש', r.map && r.card && r.sit && r.up, r);
    // משחררים לבד: משימה מעבירה את יוסף, או חצי דקה בלי לגעת
    r = await ev(() => { const H = window.__H; H.open('gears'); H.RM.walkTo(0, -8, 0, 0); H.s(3); const a = !H.R().panel && !H.R().locked && !document.querySelector('.mzp.on'); H.open('levers'); H.R().panel.idle = 28; H.s(150); const b = !H.R().panel && !H.R().locked; return { a, b }; }); ok('יוסף משתחרר לבד', r.a && r.b, r);
    // הליכה במקשים סביב כל העיגול, ב-3 רדיוסים (לפי הניווט, ובלי להיתקע)
    for (const [rad, n] of [[14, 12], [18.4, 16], [26.2, 24]]) {
      const w = []; for (let k = 0; k < 4; k++) w.push(await ev(({ rad, n, k }) => {
        const T = window.__TC3D, H = window.__H, RM = H.RM; let stuck = 0, max = 0, out = 0, cam = 0; const P = (i) => { const a = (i / n) * Math.PI * 2 + 0.14; return [Math.sin(a) * rad, -30 + Math.cos(a) * rad]; }; if (!k) { const p = P(0); RM.walkTo(p[0], p[1], 0, 0); H.s(2); }
        for (let i = (n / 4) * k + 1; i <= (n / 4) * (k + 1); i++) { const p = P(i), path = RM.path(p[0], p[1]); if (!path) { stuck += 100; continue; } T.input.hold('boost'); for (const [x, z] of path.slice(1)) { let last = 1e9, st = 0; for (let q = 0; q < 700; q++) { const c = RM.pos(), d = Math.hypot(x - c.x, z - c.z); if (d < 0.2) break; if (d > last - 0.004) st++; else st = 0; last = d; if (st > 25) { stuck++; RM.walkTo(x, z, 0, 0); break; } RM.face(Math.atan2(x - c.x, -(z - c.z))); T.input.hold('up'); T.stepOnly(d > 0.6 ? 4 : 1); const v = RM.view(); if (v && v.blocked) cam++; const R = H.R().U.uCamL.value; max = Math.max(max, Math.hypot(c.x, c.z + 30)); if (Math.hypot(R.x, R.z + 30) > 28.6 && R.z < -1.6) out++; } } T.input.clear(); }
        return { stuck, max, out, cam };
      }, { rad, n, k })); const s = w.reduce((a, b) => ({ stuck: a.stuck + b.stuck, max: Math.max(a.max, b.max), out: a.out + b.out, cam: a.cam + b.cam })); ok(`הליכה סביב העיגול ברדיוס ${rad}`, s.stuck === 0 && s.max < 28.5 && s.out === 0, s);
    }
    // נדחפים ישר אל הקיר מכל כיוון
    r = await ev(() => { const T = window.__TC3D, H = window.__H, RM = H.RM; let far = 0, cam = 0; for (let i = 0; i < 22; i++) { const a = 0.35 + (i / 21) * 5.58; let q = 27.4; while (q > 20 && H.R().walker.blocked(Math.sin(a) * q, -30 + Math.cos(a) * q, 0, 0.3)) q -= 0.4; RM.walkTo(Math.sin(a) * q, -30 + Math.cos(a) * q, Math.PI - a, 0); T.input.hold('up'); T.input.hold('boost'); T.stepOnly(50); T.input.clear(); const c = RM.pos(); far = Math.max(far, Math.hypot(c.x, c.z + 30)); RM.face(-a); T.stepOnly(20); const v = H.R().U.uCamL.value; cam = Math.max(cam, Math.hypot(v.x, v.z + 30)); } return { far, cam }; }); ok('לא יוצאים מהקיר, גם לא המצלמה', r.far < 28.5 && r.cam < 28.6, r);
    r = await ev(() => { const T = window.__TC3D, H = window.__H; H.RM.walkTo(0, -20, 0, 0); H.s(5); T.render(); const i = T.api('render').renderer().info.render; return { calls: i.calls, tris: i.triangles, people: H.RM.stats().people }; }); ok('עד 45 קריאות ציור ועד 160 אלף משולשים', r.calls <= 45 && r.tris <= 160000, r);
    r = await ev(async () => { const H = window.__H; H.RM.exit(); await new Promise((q) => setTimeout(q, 300)); await H.RM.enter('museum', { force: true }); H.s(5); const R = H.R(); return { n: Object.keys(R.museum.stamps).length, prize: R.museum.prize, parts: R.rig.count() }; }); ok('יוצאים ונכנסים: החותמות והפרס נשמרו', r.n === 9 && r.prize, r);
    ok('יציאה נקייה', await ev(async () => { const H = window.__H; H.RM.exit(); await new Promise((q) => setTimeout(q, 300)); return !H.RM.inside() && !document.querySelector('.mzp,.mzc.on') && window.__TC3D.api('render').camera().layers.mask === 1; }));
  }
  ok('בלי שגיאות', !errs.length, errs.slice(0, 5));
} finally { await browser.close(); server.close && server.close(); }
console.log(fails ? `\n✘ ${fails} נכשלו` : '\n✔ הכול עבר'); process.exit(fails ? 1 : 0);

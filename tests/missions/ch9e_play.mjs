#!/usr/bin/env node
// פרק 9, מכונה 169 (m46, m49, m50, m54): שחקן שמשחק במקשים בלבד. רק הדרך אל נקודת הפתיחה מקוצרת.
//   TC3D_DIST=<בנייה> node tests/missions/ch9e_play.mjs --only=m49 [--bad] [--resume] [--shots] [--out=dir] [--quality=low] [--step=1] [--max=שניות]
//   --bad — טעויות בכוונה (לפחות שתיים מכל סוג) לפני הצלחה · --resume — שמירה וטעינה בכל מעבר של שלב פנימי
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs'; import { seqParams, seqStart, seqSave } from './ch9_seq_io.mjs';
const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k), opt = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const OUT = path.resolve(opt('out', '/tmp/tc3d_shots/ch9e')); fs.mkdirSync(OUT, { recursive: true });
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 192, height: 108 }, BIG = { width: 1280, height: 720 };
const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 }); page.setDefaultTimeout(240000);
const errors = []; page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') errors.push(t.slice(0, 500)); else if (/במה|שלב .*נכש|stage|חדרים/.test(t)) { errors.push('warn: ' + t.slice(0, 700)); } }); page.on('pageerror', (e) => errors.push('pageerror: ' + (e.stack || e.message).slice(0, 600)));
await page.goto(server.url + `?test&rstill&nosave&flow&q=${opt('quality', 'low')}${seqParams}`);
await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const T = window.__TC3D, I = T.input, held = {}, K = ['left', 'right', 'up', 'down', 'action', 'boost', 'horn', 'camera', 'use']; window.__k = { set(o) { for (const a of K) { const v = !!o[a]; if (!!held[a] !== v) { held[a] = v; v ? I.hold(a) : I.release(a); } } }, run(n) { for (let i = 0; i < n; i += 5) T.stepOnly(5); }, tap(a) { I.tap(a); T.stepOnly(2); } }; });
const st = () => ev(() => { const T = window.__TC3D, a = T.api('missions').active(), p = T.api('player').position(), g = window.__st7, R = T.api('city').rooms(), d = g && g.debug ? g.debug() : null; if (d) for (const k in d) if (d[k] && typeof d[k] === 'object' && (d[k].step || d[k].isObject3D || d[k].ride)) delete d[k]; return { a: a && { id: a.id, step: a.stepId, phase: a.phase || '', obj: a.objective, target: a.target, intro: !!a.intro, talk: !!T.api('missions').busy?.() }, p, vid: T.api('player').vehicle(), d: d && JSON.parse(JSON.stringify(d)), room: R && R.inside() ? R.building() : null, t: T.clock ? T.clock.t : 0 }; });
const run = (n) => ev((n) => window.__k.run(n), n), set = (o) => ev((o) => window.__k.set(o), o), tap = (a) => ev((a) => window.__k.tap(a), a);
let nShot = 0; const taken = new Set();
async function shot(name, once = true) { if (!has('shots') || (once && taken.has(name))) return; taken.add(name); await page.setViewportSize(BIG); await ev(() => new Promise((r) => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); window.__TC3D.render(); window.__TC3D.render(); requestAnimationFrame(r); }))); try { await page.screenshot({ path: path.join(OUT, `${String(++nShot).padStart(2, '0')}_${name}.jpg`), type: 'jpeg', quality: 80, timeout: 90000 }); } catch (e) { console.log('צילום נכשל', e.message.split('\n')[0]); } await page.setViewportSize(SMALL); }
async function walk(t, r = 1.2, steps = 500) { return ev(([t, r, steps]) => { const T = window.__TC3D, P = T.api('player'), cam = T.api('render').camera(); let still = 0, last = null, d = 0; for (let i = 0; i < steps; i++) { const p = P.position(), dx = t.x - p.x, dz = t.z - p.z; d = Math.hypot(dx, dz); if (d < r) break; const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]), a = Math.atan2(dx, -dz) - yaw + (still > 20 ? (still % 160 < 80 ? 1.2 : -1.2) : 0); window.__k.set({ up: Math.cos(a) > 0.38, down: Math.cos(a) < -0.38, right: Math.sin(a) > 0.38, left: Math.sin(a) < -0.38, boost: d > 8 }); T.stepOnly(4); T.render(); const q = P.position(); if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.02) still += 4; else still = Math.max(0, still - 1); last = q; } window.__k.set({}); return d; }, [t, r, steps]); }
async function saveLoad() { return ev(async () => { const T = window.__TC3D; window.__k.set({}); const a = T.api('missions').active(); await T.save('ch9t'); await T.load('ch9t'); T.stepOnly(150); let b = T.api('missions').active(); if (!b && a) { T.api('missions').start(a.id, { force: true }); T.stepOnly(60); b = T.api('missions').active(); } return { was: a && a.stepId + ':' + (a.phase || ''), now: b && b.stepId + ':' + (b.phase || '') }; }); }

// ---------- איך משחקים כל משימה ----------
const bad = { n: 0 }, T00 = Date.now();
const inRoom = async (id) => { const r = await ev(() => window.__TC3D.api('city').rooms().state()); return r === 'in'; };
const roomWalk = (t) => ev((t) => { const T = window.__TC3D, RM = T.api('city').rooms(); const p = RM.pos(); if (Math.hypot(p.x - t.x, p.z - t.z) > 1.1) RM.walkTo(t.x, t.z, 0, 0); T.stepOnly(10); }, t);
async function door(s) { if (s.a.target) await walk(s.a.target, 0.6, 160); const w = await ev(() => { const T = window.__TC3D, a = T.api('missions').active(), RM = T.api('city').rooms(), id = window.__room, D = RM.door(id), P = T.api('player'); const h = Math.atan2(-D.nx, D.nz); if (RM.state() === 'out') { P.teleport(D.x, D.z, h); for (let i = 0; i < 40 && RM.state() === 'out'; i++) { window.__k.set({ up: true }); T.stepOnly(4); } window.__k.set({}); } return RM.state(); }); await page.waitForTimeout(600); await run(5); return w; }
const PLAY = {
  async m46(s) {
    const d = s.d; if (!d) return false; await ev(() => { window.__room = 'choco'; }); if (d.mode === 'done') { await run(20); return true; }
    if (!d.inn) { await door(s); return true; }
    if (d.mode === 'walk') { if (d.n) await shot('walk' + d.n); await roomWalk(d.at); await tap('action'); await run(20); return true; }
    if (d.mode === 'plug' || d.mode === 'end') { await run(30); if (s.a.phase === 'plug') { bad.pl = (bad.pl || 0) + 1; if (bad.pl === 6) await shot('heap'); if (bad.pl === 14) await shot('taste'); if (bad.pl === 18) await shot('taste2'); } return true; }
    if (d.mode === 'play' && d.g) {
      const r = await ev(({ badly }) => { const T = window.__TC3D, k = window.__k; let c = 0; const h0 = window.__st7.debug().g; for (let i = 0; i < 500; i++) { const d = window.__st7.debug(), g = d.g; if (!g || d.mode !== 'play' || g.id !== h0.id) break; if (g.hit >= h0.hit + 5) break; const wrong = badly && (d.fails[g.id] || 0) < 2; let o = {};
          if (g.id === 'tilt') { const q = g.list.filter((q) => q.x > 1.2).sort((a, b) => b.x - a.x)[0]; if (q) { const rt = (q.col === d.DARK) !== wrong; o = { right: rt, left: !rt }; } }
          else if (g.id === 'pour') { const q = g.list.find((q) => !q.full && Math.abs(q.x - d.POUR) < 0.12); if (q && !wrong) { T.input.tap('action'); c++; } else if (wrong && i % 25 === 0) T.input.tap('action'); }
          else { const q = g.list.filter((q) => q.y > 1).sort((a, b) => a.y - b.y)[0]; if (q && !wrong) { const dx = q.x1 - g.x; o = { right: dx < -0.15, left: dx > 0.15 }; } }
          k.set(o); T.stepOnly(3); } k.set({}); return window.__st7.debug().g; }, { badly: has('bad') }); if (r && r.hit > 4) await shot('play_' + r.id); return true;
    }
    await run(20); return true;
  },
  async m54(s) {
    const d = s.d; if (!d) return false;
    if (d.mode === 'out') { bad.o = (bad.o || 0) + 1; if (d.t > 1 && d.t < 3) await shot('city_on'); if (d.t > 5.6 && d.t < 7.6) await shot('city_mid'); if (d.t > 9.9 && d.t < 11) await shot('city_off'); await run(d.t > 100 ? 40 : 24); return true; }
    if (s.a.step === 'm54.s2') { await ev((b) => { window.__room = 'aquarium'; if (b && window.__bad54 === undefined) window.__bad54 = 20; }, has('bad')); if (!d.inn) { await shot('street_dark'); await door(s); return true; }
      if (d.mode === 'walk' && d.at) { await roomWalk(d.at); await tap('action'); await run(8); return true; } if (d.mode === 'pump') { await ev(() => { for (let i = 0; i < 40; i++) { const q = window.__st7.debug(); if (q.mode !== 'pump' || q.air[q.cur] > 0.9) break; window.__k.set({ left: i % 2 === 0, right: i % 2 === 1 }); window.__TC3D.stepOnly(window.__bad54 > 0 ? (window.__bad54--, 6) : 14); } window.__k.set({}); }); await shot('pump' + d.cur); if ((await st()).d.air[d.cur] >= 0.78) { await tap('action'); } return true; } await run(30); return true; }
    if (s.a.step === 'm54.s3') { await ev(() => { window.__room = 'power'; }); if (!d.inn) { await door(s); return true; }
      if (d.film) { const n = d.on.filter(Boolean).length; await run(100); if (has('shots') && !taken.has('f' + n + d.trips)) { taken.add('f' + n + d.trips); await shot((d.mode === 'end' ? 'end' : 'film') + n + (d.trips ? 'trip' : '')); } if (d.mode === 'end') { await run(420); await shot('all'); } return true; }
      if (d.mode === 'play') { let b = d.best; if (has('bad') && d.trips < 3) { b = d.trips === 0 ? 0 : d.trips === 1 ? [5, 0].find((q) => !d.on[q]) : b === 1 ? 0 : b; } if (b === undefined || b < 0) { await run(30); return true; } if (d.surge > 0 && !has('bad')) await run(60);
        if (b === 'valve') { await roomWalk({ x: 9.4, z: -12.4 }); await tap('action'); await run(150); return true; } await roomWalk({ x: -4.75 + b * 1.9, z: -17.6 }); await shot('control'); await tap('action'); await run(10); return true; } await run(40); return true; }
    return false;
  },
  async m50(s) {
    const d = s.d; if (!d) return false;
    if (s.a.step === 'm50.s1') { if (d.mode === 'go' && s.a.target) await walk(s.a.target, 3.5); await run(40); if (d.mode === 'show') { bad.w = (bad.w || 0) + 1; if (bad.w === 5) await shot('official'); } if (d.mode === 'dead') await shot('dead'); return true; }
    if (d.mode === 'wire' || d.mode === 'ready') { const t = await ev(() => window.__st7.debug().spot); await walk(t, 0.9, 120); if (d.mode === 'ready') { await shot('ready'); await tap('action'); await run(6); return true; } await set({ action: true }); await run(90); await set({}); await run(4); return true; }
    if (d.mode === 'play') {
      const r = await ev(({ badly, cuts }) => { const T = window.__TC3D, K = ['left', 'up', 'down', 'right'], dt0 = window.__st7.debug().S; if (!dt0) { T.stepOnly(20); return {}; } let held = 0;
        for (let i = 0; i < 900; i++) { const S = window.__st7.debug().S; if (!S) break; const q = S.chart.find((q) => !q.done && q.t > S.t - 0.06), o = {}; if (held > 0) { held--; o[window.__hk] = true; } else if (q && Math.abs(q.t - S.t) < 0.05) { window.__hk = K[badly ? (q.i + 1 + i % 2) % 4 : q.i]; o[window.__hk] = true; held = q.hold ? 14 : 5; } window.__k.set(o); T.stepOnly(2); for (const c of cuts) if (S.t < c && S.t + 0.05 >= c) return { cut: c, S: { t: S.t, hit: S.hit, off: S.off, miss: S.miss, total: S.chart.length } }; } window.__k.set({}); const S = window.__st7.debug().S; return { S: S && { t: S.t, hit: S.hit, close: S.close, off: S.off, miss: S.miss, total: S.chart.length } }; }, { badly: has('bad'), cuts: has('shots') ? [8.2, 20.4, 34.6, 46.2, 58.3, 64.4] : [] });
      if (r.cut) await shot('play' + r.cut); if (r.S) bad.S = r.S; return true;
    }
    if (d.mode === 'end') { await run(60); bad.e = (bad.e || 0) + 1; if (bad.e === 4) await shot('end'); if (bad.S) { console.log('      ', JSON.stringify(bad.S)); bad.S = null; } return true; }
    await run(20); return true;
  },
  async m49(s) {
    const d = s.d; if (!d) return false; if (has('trace') && d.s) console.log('   ·', d.mode, d.cp, d.s.s.toFixed(1), d.s.v.toFixed(2), 'off', d.s.off && d.s.off.toFixed(2), d.s.at, d.horns, Math.round((Date.now() - T00) / 1000) + 's');
    if (s.a.step === 'm49.s1') { if (s.a.target) await walk(s.a.target, 3); await run(20); return true; }
    if (d.mode === 'climb') { if (s.a.target) await walk(s.a.target, 2); await tap('action'); await run(20); return true; }
    if (d.mode !== 'drive' || !d.s) { if (d.mode === 'lift') await shot('lift'); bad.p = (bad.p || 0) + (d.mode === 'pull' ? 1 : 0); if (bad.p === 2 || bad.p === 8) await shot('pull' + bad.p); if (d.mode === 'pull' && d.horns > 1) await shot('outside'); await set({}); await run(40); return true; }
    if (has('jump') && d.cp === 0 && !bad.j) { bad.j = 1; await ev(() => { window.__st7.debug().rig.D.put(222); }); } if (has('jump') && d.cp === 1 && bad.j < 2) { bad.j = 2; await ev(() => { window.__st7.debug().rig.D.put(436); }); await run(60); } if (has('jump') && d.cp === 2 && bad.j < 3) { bad.j = 3; await ev(() => { window.__st7.debug().rig.D.put(548); }); }
    // הנהיגה עצמה בתוך הדף: החלטה בכל 6 צעדים, עד שמשהו מתחלף או שמגיעים לנקודת צילום
    const r = await ev(({ badly, marks }) => { const T = window.__TC3D, g = window.__st7; const key = () => { const a = T.api('missions').active(); return a ? a.stepId + ':' + a.phase : ''; }, k0 = key();
      for (let i = 0; i < 700; i++) {
        const d = g.debug(); if (d.mode !== 'drive' || !d.s || key() !== k0) break; const x = d.s.s, v = d.s.v; let stop = 1e9, lim = 13;
        if (d.s1 === 'red') stop = 236 - 6 - x; else if (d.s2 === 'red' && x > 300) stop = 580 - 6 - x; if (x > 200 && x < 432) lim = x < 300 ? 9 : 4.8; if (d.s2 === 'green') stop = d.dockS - x;
        if (badly && d.bad < 3) { if (d.cp === 0) stop = 1e9; else lim = 13; }
        const vmax = Math.min(lim, stop > 1e8 ? 99 : Math.sqrt(1.9 * Math.max(0, stop))), o = {}; if (stop < -d.tol && v < 0.1) { if (v > -0.05 && !(window.__rev > 5)) window.__rev = (window.__rev || 0) + 1; else o.down = true; } else if (v < 0) o.up = stop > 1; else if (stop > 0) window.__rev = 0;
        if (stop < -d.tol && v < 0.1) { /* אחורה */ } else if (v > vmax + 0.05) o.down = true; else if (v < vmax - 0.4 && stop > 0.6) o.up = true; else if (stop < 0.6 && v > 0) o.down = true; if (x > 335 && x < 350) o.horn = true;
        window.__k.set(o); T.stepOnly(6); for (const m of marks) if (x < m && d.s.s >= m - 6 && Math.abs(x - m) < 3) return { mark: m }; if (Math.abs(stop) < 6 && d.s2 === 'green' && marks.includes(784)) return { mark: 784 };
      } window.__k.set({}); return {}; }, { badly: has('bad'), marks: has('shots') ? [212, 392, 520, 784].filter((m) => !taken.has('s' + m)) : [] });
    if (r.mark) { await shot('s' + r.mark); taken.add('s' + r.mark); } return true;
  },
};
async function play(id) {
  const t0 = Date.now(); bad.n = 0;
  if (!(await seqStart(ev, id))) await ev(async (id) => { const T = window.__TC3D; T.api('missions').start(id, { force: true }); T.stepOnly(30); }, id); await ev(() => new Promise((r) => setTimeout(r, 1500)));
  let last = '', stuck = 0, steps = [], n = 0, prevStep = '', loads = 0; const saved = new Set(), MAX = +opt('max', 100) * 1000;
  for (;;) {
    const s = await st(); n++;
    if (!s.a) { const done = await ev((id) => window.__TC3D.api('missions').isDone(id), id); ok(`${id} הושלמה`, done, `${steps.join(' → ')} · ${Math.round((Date.now() - t0) / 1000)} שנ' · טעויות ${bad.n}`); break; }
    const mis = s.d && (s.d.bad || s.d.trips || (s.d.fails && Object.values(s.d.fails).reduce((a, b) => a + b, 0))) || 0; if (mis > bad.n) { bad.n = mis; console.log('      כישלון', mis, 'ב-' + s.a.step + ':' + s.a.phase); }
    const key = s.a.step + ':' + s.a.phase; if (key !== last) { console.log(`   ${key}  | ${s.a.obj || ''}`); if (has('resume') && last && !saved.has(key)) { saved.add(key); loads++; const r = await saveLoad(); ok('שמירה וטעינה ב-' + key, r.now && r.now.split(':')[0] === s.a.step, JSON.stringify(r)); last = r.now || ''; steps.push('↺'); continue; } last = key; stuck = 0; steps.push(key.split('.')[1]); }
    if (s.a.step !== prevStep) { prevStep = s.a.step; if (s.a.target && Math.hypot(s.a.target.x - s.p.x, s.a.target.z - s.p.z) > 60) { await ev((t) => { const T = window.__TC3D; if (T.api('player').vehicle()) T.api('player').exit(true); T.api('player').teleport(t.x + 14, t.z + 4, 0); T.stepOnly(20); T.render(); }, s.a.target); } }
    if (Date.now() - t0 > MAX) { ok(`${id} הושלמה`, false, 'נגמר הזמן ב-' + key + ' ' + JSON.stringify(s.d).slice(0, 500)); break; }
    const did = PLAY[id] ? await PLAY[id](s) : false; if (!did) { await run(30); await tap('action'); await run(10); } if (n % 6 === 0) await tap('action').catch(() => {});
  }
}
if (has('eval')) console.log(JSON.stringify(await ev(opt('code', '1'))));
for (const id of opt('only', 'm49').split(',')) await play(id);
await seqSave(ev); ok('בלי שגיאות', errors.length === 0, [...new Set(errors)].slice(0, 6).join(' | '));
await browser.close(); server.close && server.close(); process.exit(res.every(Boolean) ? 0 : 1);

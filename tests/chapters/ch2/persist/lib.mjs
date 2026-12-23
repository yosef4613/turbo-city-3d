// [סבב 7, פרק 2, סוכן C — שמירה, טעינה, רצף וביצועים] עזרים משותפים לתסריטים של tests/chapters/ch2/persist.
// דפדפן SwiftShader אחד, מצב בדיקה עם מקלדת אמיתית (?test&rstill&keys), בוט נהיגה לאורך רשת הכבישים (מבוסס על
// tests/qa/r5/chapters.mjs — המקשים ב-page.keyboard), ומד ביצועים לכל פריים (T.step עטוף: CPU של המשחק דרך
// T.timing/T.takeTiming, זמן הקיר performance.now סביב T.step, והאירועים שקרו באותו פריים).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../../tools/serve.mjs';
import { loadWorld } from '../../../missions/world_node.mjs';
import { createRoadNet } from '../../../../src/systems/missions/roadnet.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
export const OUT = process.env.CH2C_OUT || '/tmp/ch2/C';
fs.mkdirSync(OUT, { recursive: true });
export const argv = process.argv.slice(2);
export const arg = (k, d) => { const a = argv.find((x) => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : argv.includes(k) ? true : d; };

const world = loadWorld();
export const net = createRoadNet(world.roads);
export const poi = (id) => (world.poi || []).find((p) => p.id === id) || null;
// מסלול על הכבישים (כמו ה-GPS) — [[x,z], …]
export function roadPath(a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

export const results = [];
export function ok(name, cond, info = '') { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); return !!cond; }
export const log = (...a) => console.log('   ', ...a);

export async function launch() {
  return chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
}

// ---------- הבוט ומד הביצועים (בתוך הדף) ----------
export const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
  const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
  const set = async (k, v) => { if (keys[k] !== v) { keys[k] = v; await window.kbd(CODE[k], v); } };
  const off = async () => { for (const k in keys) await set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  async function drive(pts, o) {
    o = o || {};
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tg0 = (M.active() || {}).target;
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, maxK = 0, unstuck = 0, revs = 0;
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    let N = o.N || 5;
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) break;
      let best = 1e18, bs = s;
      for (let j = Math.max(1, i - 2); j < Math.min(pts.length, i + 14); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], bx = pts[j][0], bz = pts[j][1];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        let t = ((v.x - ax) * dx + (v.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
        const px = ax + dx * t, pz = az + dz * t, d = (v.x - px) ** 2 + (v.z - pz) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
      }
      s = Math.max(s, bs);
      const spd = Math.abs(v.speed || 0);
      const left = total - s;
      const look = 6 + spd * 0.6;
      const tp = at(s + look);
      const want = Math.atan2(tp[0] - v.x, -(tp[1] - v.z));
      const err = wrap(want - v.heading);
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      const curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      // צעדים לפריים: בקו ישר ומהר — יותר (פחות ציור ב-SwiftShader), בפנייה / ליד היעד / תקיעה — פחות
      if (o.adaptive) N = curv > 0.3 || left < 90 || spd < 6 || rev > 0 ? 3 : 8;
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('down', true); await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false);
      } else {
        await set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        await set('up', spd < vmax);
        await set('left', err < -0.06); await set('right', err > 0.06);
        await set('handbrake', false);
        if (o.boost) await set('boost', spd > 8 && curv < 0.35 && Math.abs(err) < 0.1);
      }
      T.step(N);
      ticks += N;
      const a = M.active();
      if (key(a) !== k0 || (o.race && tkey(a && a.target) !== tkey(tg0))) { await off(); return { why: 'step', ticks, s, total, maxK, unstuck }; }
      if (o.until && window.__until && window.__until()) { await off(); return { why: 'until', ticks, s, total, maxK, unstuck }; }
      if (vmax === 0 && spd < 1.5) { await off(); return { why: 'end', ticks, s, total, maxK, unstuck }; }
    }
    await off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck };
  }
  return { drive, off, key };
})();

// לכידת השמירה האחרונה (JSON.stringify של {v, clock, systems}) — כדי להזריק אותה ל-localStorage במשחק הרגיל
(() => { const js = JSON.stringify; JSON.stringify = function (v, ...r) { if (v && v.v === 1 && v.clock && v.systems) window.__lastSave = v; return js.call(this, v, ...r); }; })();

// מד הביצועים: עוטף את T.step. לכל קריאה — זמן קיר (performance.now), CPU של המשחק (Σupdate + Σframe בלי ה-frame של
// render — הציור, שב-SwiftShader מחכה ל-GPU בתוכנה), הציור (render.f), שלוש המערכות הכבדות, והאירועים שקרו בפריים.
window.__perf = (() => {
  const T = window.__TC3D;
  const orig = T.step.bind(T);
  const S = { on: false, frames: 0, steps: 0, rec: [], wall: [], cpu: [], label: '', lastSeq: 0, cpuThr: 25, wallThr: 600, keep: 6000, lastI: null };
  const lastEv = () => { const h = T.events(1); return h.length ? h[0].seq : 0; };
  T.step = function (n = 1) {
    if (!S.on) return orig(n);
    const t0 = performance.now();
    const r = orig(n);
    const wall = performance.now() - t0;
    const tm = T.takeTiming();
    let u = 0, fr = 0, rf = 0, ru = 0;
    for (const s in tm) { u += tm[s].u; if (s === 'render') { rf = tm[s].f; ru = tm[s].u; } else fr += tm[s].f; }
    const cpu = u + fr;
    S.frames++; S.steps += n;
    S.wall.push(Math.round(wall * 10) / 10); S.cpu.push(Math.round(cpu * 10) / 10);
    // האירועים מאז הפריים הקודם
    const evs = [];
    const h = T.events(40);
    for (const e of h) if (e.seq > S.lastSeq) evs.push(e.type + (e.payload && e.payload.id ? ':' + e.payload.id : '') + (e.type === 'clock:phase' ? ':' + e.payload.phase : '') + (e.type === 'ui:toast' && e.payload && e.payload.text ? ':' + String(e.payload.text).slice(0, 12) : ''));
    if (h.length) S.lastSeq = h[h.length - 1].seq;
    const a = T.api('missions').active();
    const k = a ? a.id + '/' + a.stepId + (a.phase ? '/' + a.phase : '') + (a.need ? '/need' : '') : '-';
    if (k !== S.prevK) { evs.push('k:' + k); S.prevK = k; }
    // מעבר שער במירוץ — היעד (השער הבא) התחלף
    const tg = a && a.type === 'race' && a.phase === 'run' && a.target ? Math.round(a.target.x) + ',' + Math.round(a.target.z) : '';
    if (tg && S.prevTg && tg !== S.prevTg) evs.push('gate');
    S.prevTg = tg;
    const interesting = evs.some((e) => /^(mission:|race:|npc:converse|story:chapter|core:|clock:phase|weather:|ui:banner|k:|gate)/.test(e));
    if (interesting) S.lastI = { e: evs.filter((e) => !/^(vehicle:|traffic:|city:|transit:|audio:)/.test(e)).join(' '), f: S.frames };
    if (wall > S.wallThr || cpu > S.cpuThr || interesting) {
      const top = Object.entries(tm).map(([s, v]) => [s, +(v.u + (s === 'render' ? 0 : v.f)).toFixed(1)]).sort((x, y) => y[1] - x[1]).slice(0, 4);
      if (S.rec.length < S.keep) S.rec.push({ f: S.frames, tick: T.state().tick, n, wall: +wall.toFixed(1), cpu: +cpu.toFixed(1), render: +rf.toFixed(1), renderU: +ru.toFixed(1), top, evs: evs.filter((e) => !/^(vehicle:(collision|nitro|spawned|despawned)|traffic:|city:|transit:)/.test(e)), k, label: S.label, after: S.lastI ? [S.lastI.e, S.frames - S.lastI.f] : null });
    }
    return r;
  };
  return {
    start(label) { S.on = true; T.timing(true); T.takeTiming(); S.lastSeq = lastEv(); if (label != null) S.label = label; },
    stop() { S.on = false; T.timing(false); },
    label(l) { S.label = l; },
    take() { const o = { frames: S.frames, steps: S.steps, rec: S.rec, wall: S.wall, cpu: S.cpu }; S.rec = []; S.wall = []; S.cpu = []; S.frames = 0; S.steps = 0; return o; },
    S,
  };
})();
`;

// פתיחת המשחק במצב בדיקה + הזרקת הבוט. מחזיר עזרים.
export async function openTest(browser, { q = '?test&rstill&keys&nosave', w = 192, h = 108, extra = '' } = {}) {
  const server = await serve(DIST, 0);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(server.url + q + extra);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const loadSec = (Date.now() - t0) / 1000;
  await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
  await page.addScriptTag({ content: BOT });
  const G = makeHelpers(page, errors);
  G.server = server; G.loadSec = loadSec;
  G.close = async () => { await page.close(); await server.close(); };
  return G;
}

export function makeHelpers(page, errors) {
  const ev = (fn, a) => page.evaluate(fn, a);
  const G = { page, errors, ev, notes: [], timings: [] };
  G.st = () => ev(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
    const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
    const s = T.state();
    return { tick: s.tick, tod: s.tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, dmg: v ? v.damage : 0, money: T.api('economy').money(), retry: s.missions.retry, done: s.missions.done, ui: s.ui };
  });
  const TAPC = { use: 'KeyE', mission: 'KeyG', action: 'KeyF' };
  G.tap = async (a) => { await page.keyboard.down(TAPC[a] || a); await page.keyboard.up(TAPC[a] || a); };
  G.step = (n) => ev((n) => { window.__TC3D.step(n); }, n);
  // הליכה/ריצה ~5 מ'/שנ׳ (הזמן עובר באמת), ואז השחקן במקום
  G.walkTo = async (t) => {
    const s = await G.st();
    if (s.vid) { await G.tap('use'); await G.step(90); }
    const p = (await G.st()).p;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    const n = Math.round((d / 5) * 60);
    for (let k = 0; k < n; k += 60) await G.step(Math.min(60, n - k));
    await ev((t) => window.__TC3D.api('player').teleport(t.x, t.z, 0), t);
    await G.step(10);
    return d;
  };
  G.enterVehicle = async (vid) => {
    const info = await ev((vid) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const v = V.get(vid); const p = P.position(); return v && { x: v.x, z: v.z, h: v.heading, d: Math.hypot(v.x - p.x, v.z - p.z), cur: P.vehicle() }; }, vid);
    if (!info) return false;
    if (info.cur === vid) return true;
    if (info.cur) { await G.tap('use'); await G.step(90); }
    await G.walkTo({ x: info.x + Math.cos(info.h) * 2.2, z: info.z + Math.sin(info.h) * 2.2 });
    for (let k = 0; k < 3; k++) {
      await G.tap('use');
      await G.step(120);
      if ((await ev(() => window.__TC3D.api('player').vehicle())) === vid) return true;
    }
    G.notes.push('F ליד הרכב לא הכניס אליו — ' + vid);
    await ev((vid) => window.__TC3D.api('player').enter(vid), vid);
    await G.step(90);
    return (await ev(() => window.__TC3D.api('player').vehicle())) === vid;
  };
  G.driveTo = async (t, o = {}) => {
    const s = await G.st();
    const pts = roadPath({ x: s.p.x, z: s.p.z }, t);
    return ev(([pts, o]) => window.__bot.drive(pts, { ...o }), [pts, o]);
  };
  G.waitChange = async (maxTicks = 60 * 120, every = 60) => {
    const k0 = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
    let n = 0;
    while (n < maxTicks) {
      await G.step(every); n += every;
      const k = await ev(() => window.__bot.key(window.__TC3D.api('missions').active()));
      if (k !== k0) return n;
    }
    return n;
  };
  let seq = 0;
  G.evlog = [];
  G.pullEvents = async () => {
    const evs = await ev((s) => window.__TC3D.events(300).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);
    for (const e of evs) { seq = Math.max(seq, e.seq); G.evlog.push(e); }
    return evs;
  };
  G.shot = async (name, { w = 960, h = 540 } = {}) => {
    const vp = page.viewportSize();
    await page.setViewportSize({ width: w, height: h });
    await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await page.setViewportSize(vp);
    return path.join(OUT, name + '.png');
  };
  G.hud = () => ev(() => (document.getElementById('hud').innerText || '').replace(/\s+/g, ' ').slice(0, 500));
  G.sysErrors = () => ev(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
  return G;
}

const BOLT_STEPS = [172, 141, 117]; // צעדים עד 40 נ״מ בכל בורג (ch2_m08.js ‏BOLTS)
async function pressAction(G, obj) {
  const { page, step } = G;
  const hold = /החזק/.test(obj), bolt = /שחרר על/.test(obj);
  await page.keyboard.down('KeyF');
  if (bolt) { await step(BOLT_STEPS[Math.min(G.bolts || 0, 2)]); G.bolts = (G.bolts || 0) + 1; }
  else if (hold) for (let k = 0; k < 40; k++) { await step(15); const a = (await G.st()).a; if (!a || !(a.objective || '').startsWith('F — ') && !/%/.test(a.objective || '')) break; }
  else await step(2);
  await page.keyboard.up('KeyF');
  await step(bolt ? 60 : 30);
}

// ---------- משימה אחת כמו שחקן (מ-chapters.mjs, עם hooks לנקודות שמירה) ----------
// o.hook(s, G) — נקרא בכל שינוי מצב (שלב/שלב-משנה); מחזיר 'abort' כדי לעצור. o.retry — מספר "נסה שוב" מותרים.
export async function playMission(G, id, o = {}) {
  const { ev, st, step, tap } = G;
  let s = await st();
  let waited = 0;
  const w0 = s.tick;
  while (!s.avail.some((a) => a.id === id) && waited < 60 * 240) { await step(60); waited += 60; s = await st(); }
  const av = s.avail.find((a) => a.id === id);
  const waitSec = Math.round((s.tick - w0) / 60);
  if (!av) { ok(`${id}: זמינה`, false, 'לא נפתחה אחרי ' + waitSec + ' שנ׳'); return { id, completed: false, waitSec }; }
  const t0 = s.tick;
  log(`— ${id}: זמינה אחרי ${waitSec} שנ' המתנה; מתחילים (${s.vid ? 'ברכב ' + s.vtype : 'ברגל'}, ${Math.round(s.p.x)},${Math.round(s.p.z)}, ${s.tod.toFixed(2)})`);
  if (av.x != null) {
    const d = Math.hypot(av.x - s.p.x, av.z - s.p.z);
    if (d > 20) {
      if (s.vid) { const r = await G.driveTo({ x: av.x, z: av.z }, { stopShort: 6, slowEnd: true }); log(`נסיעה לסמן ${id}: ${Math.round(r.s)} מ', ${Math.round(r.ticks / 60)} שנ׳ (${r.why})`); }
      else await G.walkTo({ x: av.x + 3, z: av.z });
    }
  }
  if (o.beforeG) await o.beforeG(G);
  await tap('mission');
  await step(5);
  s = await st();
  if (!s.a || s.a.id !== id) { ok(`${id}: G מתחיל`, false, JSON.stringify(s.a) + ' p=' + Math.round(s.p.x) + ',' + Math.round(s.p.z)); return { id, completed: false, waitSec }; }
  return runActive(G, id, { ...o, t0, waitSec });
}

// ממשיך משימה שכבר פעילה (גם אחרי "נסה שוב")
export async function runActive(G, id, o = {}) {
  const { ev, st, step, tap } = G;
  let s = await st();
  const t0 = o.t0 ?? s.tick;
  await G.pullEvents();
  const seq0 = G.evlog.length ? G.evlog[G.evlog.length - 1].seq : 0;
  let guard = 0, last = '', same = 0, retries = 0;
  const steps = [];
  while (guard++ < 2500) {
    s = await st();
    if (!s.a) {
      // נכשלה? "נסה שוב" (G) אם מותר
      const evs = await G.pullEvents();
      const failed = G.evlog.filter((e) => e.seq > seq0 && e.type === 'mission:failed' && e.p.id === id);
      const completed = G.evlog.some((e) => e.seq > seq0 && e.type === 'mission:completed' && e.p.id === id);
      if (!completed && failed.length > retries && retries < (o.retry ?? 0) && s.retry === id) {
        retries++;
        log(`   נכשלה (${failed[failed.length - 1].p.reason}) — "נסה שוב" #${retries} (G)`);
        if (o.onFail) await o.onFail(G, failed[failed.length - 1]);
        await step(60);
        await tap('mission');
        await step(10);
        continue;
      }
      break;
    }
    if (s.a.id !== id) { G.notes.push(`${id}: פעילה אחרת ${s.a.id}`); break; }
    const k = [s.a.stepId, s.a.phase, s.a.need, s.a.intro].join('|');
    if (k !== last) {
      log(`${((s.tick - t0) / 60).toFixed(0).padStart(4)} שנ׳ · ${s.a.stepId} ${s.a.type}${s.a.phase ? '/' + s.a.phase : ''}${s.a.need ? ' need=' + s.a.need : ''}${s.a.intro ? ' (פתיח)' : ''} — "${s.a.objective}"${s.a.target ? ` → ${Math.round(s.a.target.x)},${Math.round(s.a.target.z)} r${s.a.target.radius}` : ''} [${s.tod.toFixed(2)}]`);
      steps.push({ k, t: Math.round((s.tick - t0) / 60) });
      last = k; same = 0;
      if (o.hook) { const r = await o.hook(s, G); if (r === 'abort') return { id, aborted: true, steps }; if (r === 'again') { last = ''; continue; } }
    } else same++;
    if (o.every) { const r = await o.every(s, G); if (r === 'abort') return { id, aborted: true, steps }; if (r === 'again') { last = ''; continue; } }
    if (same > (['chase', 'follow', 'race'].includes(s.a.type) ? 400 : 40)) { G.notes.push(`${id}: תקוע ב-${k}`); break; }
    const a = s.a;
    if (a.intro || a.type === 'talk') { await G.waitChange(60 * 90); continue; }
    // כמו שחקן: "F — …" (לחיצה / החזקה עד שההנחיה מתחלפת; מפתח המומנט — משחררים על 40)
    if (/^F — /.test(a.objective || '')) { await pressAction(G, a.objective); continue; }
    if (a.need === 'role' || a.need === 'vehicle' || a.needVid) {
      const vid = a.needVid || (a.target && (await ev((t) => window.__TC3D.api('vehicles').nearest(t.x, t.z, 8), a.target)));
      if (vid) { await G.enterVehicle(vid); continue; }
      if (a.need === 'vehicle' && o.spawnCar) { await o.spawnCar(G); continue; }
    }
    if (a.need === 'foot' || a.need === 'exit') { await tap('use'); await step(90); continue; }
    if (a.type === 'wait_time') {
      if (a.target) { await G.driveTo({ x: a.target.x, z: a.target.z }, { stopShort: 3, slowEnd: true }); await step(30); continue; }
      if (o.noSkip) { await G.waitChange(60 * 120); continue; }
      await step(120);
      if (/G — לדלג/.test(a.objective || '')) await tap('mission');
      await G.waitChange(60 * 60);
      continue;
    }
    if (/^G — /.test(a.objective || '')) { await tap('mission'); await step(60); continue; }
    if (a.target) {
      const tg = a.target;
      if (tg.radius === 4) { // "קח את הרכב" (מטרות ברגל קטנות אחרות — תריס, וו, כיסא — אינן רכב)
        const tv = await ev((t) => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const id = V.nearest(t.x, t.z, 5); return id && id !== P.vehicle() ? id : null; }, tg);
        if (tv) { await G.enterVehicle(tv); continue; }
      }
      if (!s.vid) {
        const far = Math.hypot(tg.x - s.p.x, tg.z - s.p.z) > 150;
        const car = far && (await ev((p) => window.__TC3D.api('vehicles').nearest(p.x, p.z, 80, (o) => o.driver !== 'ai'), s.p));
        if (car && (await G.enterVehicle(car))) continue;
        await G.walkTo({ x: tg.x, z: tg.z });
        await G.waitChange(60 * 3);
        continue;
      }
      const slow = a.type === 'deliver' || a.type === 'drive_to';
      const race = a.type === 'race' && a.phase === 'run';
      const speed = a.type === 'race' ? (o.raceSpeed || 30) : a.type === 'rescue' ? (o.deliverSpeed || 14) : 19;
      const r = await G.driveTo({ x: tg.x, z: tg.z }, { stopShort: Math.min(4, (tg.radius || 10) * 0.3), slowEnd: slow, speed, race, boost: race && o.boost, N: o.N, adaptive: o.adaptive });
      if (o.verbose) log(`   נהיגה: ${Math.round(r.s)}/${Math.round(r.total)} מ' ב-${Math.round(r.ticks / 60)} שנ׳, שיא ${r.maxK} קמ"ש (${r.why}${r.unstuck ? ', חילוץ ×' + r.unstuck : ''})`);
      if (r.unstuck) G.notes.push(`${id}/${a.stepId}: הבוט נחלץ ${r.unstuck} פעמים`);
      if (r.why === 'end' || r.why === 'timeout') await step(90);
      continue;
    }
    await G.waitChange(60 * 30);
  }
  await G.pullEvents();
  s = await st();
  const secs = Math.round((s.tick - t0) / 60);
  const evs = G.evlog.filter((e) => e.seq > seq0);
  const failed = evs.filter((e) => e.type === 'mission:failed' && e.p.id === id);
  const completed = evs.some((e) => e.type === 'mission:completed' && e.p.id === id);
  return { id, completed, secs, waitSec: o.waitSec, failed: failed.map((f) => f.p.reason), retries, steps, money: s.money };
}

// הגעה לפרק 2 (מותר — "כדי להגיע למקום"): m01–m05 מתחילות ומסתיימות בכוח, ואז השחקן בטנדר הישן ליד המוסך
export async function toChapter2(G, { car = 'oldpickup', at = 'garage_turbo' } = {}) {
  await G.ev(([car, at]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), W = T.api('world'), C = T.api('city');
    for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) { M.start(id, { force: true }); T.step(5); M.complete(); T.step(5); }
    const p = W.poi(at);
    const n = C.nearestRoad(p.x, p.z, 200) || { x: p.x, z: p.z, heading: 0 };
    let vid = P.vehicle();
    if (vid) { P.exit && P.exit(); T.step(60); }
    vid = V.spawn(car, { x: n.x, z: n.z, heading: n.heading || 0 }, { driver: 'none' });
    T.step(2); P.teleport(n.x + 3, n.z, 0); T.step(3); P.enter(vid); T.step(60);
  }, [car, at]);
}

export function summary() {
  const bad = results.filter((r) => !r.pass);
  console.log(bad.length ? `\n${bad.length} נכשלו מתוך ${results.length}` : `\nהכול עבר (${results.length})`);
  return bad.length;
}
export const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0; };

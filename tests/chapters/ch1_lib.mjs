// עזרים לבדיקת הפרקים (tests/chapters): דפדפן SwiftShader, ‏?test&rstill&keys — צעדים ידניים, מקלדת אמיתית (page.keyboard),
// ו-__TC3D רק לקריאת מצב (ולהגעה למקום ב---from). כל המקשים של הנהיגה/ההליכה/F/G/1 — ב-page.keyboard.
// רושם אירועים (window.__rec): כל T.step עוטף משיכה של היסטוריית האירועים (300 אחרונים) — לא מאבדים אירועים בנסיעה ארוכה.
// גם ui.phoneMessage / toast / choice נרשמים (הודעות msg של ריבי לא עוברות ב-audio).
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

export const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };

// ---------- בתוך הדף: הרשם ----------
const REC = `
(() => {
  const T = window.__TC3D;
  const KEEP = /^(mission:|audio:voice|economy:unlocked|money:changed|story:|ui:choice|ui:gps|vehicle:destroyed|police:busted|police:wanted|npc:|job:|core:saved|core:loaded|player:enter-vehicle|player:exit-vehicle|vehicle:tow)/;
  const R = window.__rec = { seq: (T.events(1)[0] || { seq: 0 }).seq, tick: T.state().tick, log: [], msgs: [], toasts: [], choices: [], voices: new Map(), overlaps: [], subMiss: [], lost: 0 };
  const slim = (p) => { if (!p || typeof p !== 'object') return p; const o = {}; for (const k in p) { const v = p[k]; o[k] = typeof v === 'string' ? v.slice(0, 120) : (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v); } return o; };
  const sub = () => { const el = document.querySelector('.sub'); return el && el.classList.contains('on') ? el.textContent : ''; };
  const phoneTxt = () => { const el = document.querySelector('.phone'); return el ? el.textContent : ''; };
  function pull() {
    const evs = T.events(300);
    if (evs.length && evs[0].seq > R.seq + 1) R.lost += evs[0].seq - R.seq - 1;
    for (const e of evs) {
      if (e.seq <= R.seq) continue;
      R.seq = e.seq;
      if (!KEEP.test(e.type)) continue;
      const p = slim(e.payload || {});
      R.log.push({ seq: e.seq, tick: R.tick, type: e.type, p });
      if (e.type === 'audio:voice-start') {
        const busy = [...R.voices.values()].filter((v) => v.channel !== 'radio' && p.channel !== 'radio');
        if (busy.length) R.overlaps.push({ tick: R.tick, line: p.lineId, with: busy.map((v) => v.lineId) });
        R.voices.set(p.id, { lineId: p.lineId, channel: p.channel, tick: R.tick });
        const snip = String(p.text || '').slice(0, 14);
        if (snip && !sub().includes(snip) && !phoneTxt().includes(snip)) R.subMiss.push({ tick: R.tick, line: p.lineId });
      }
      if (e.type === 'audio:voice-end') R.voices.delete(p.id);
    }
  }
  const step0 = T.step;
  // כל מה שקרה בצעד מקבל את ה-tick של תחילת הצעד (גם האירועים וגם ההודעות/התראות שנרשמו בתוכו)
  T.step = (n) => { const r = step0(n); pull(); R.tick += n || 0; return r; };
  const U = T.api('ui');
  for (const [k, arr] of [['phoneMessage', 'msgs'], ['toast', 'toasts'], ['choice', 'choices']]) {
    const f = U[k];
    U[k] = function (a, b, c) {
      if (k === 'phoneMessage') R.msgs.push({ tick: R.tick, from: a, text: String(b || '').slice(0, 120), app: c && c.app, lineId: (c && c.lineId) || null, mission: (c && c.mission) || null });
      else if (k === 'toast') R.toasts.push({ tick: R.tick, text: String(a || '').slice(0, 120), kind: b && b.kind });
      else R.choices.push({ tick: R.tick, id: a, q: b, opts: c });
      return f.apply(this, arguments);
    };
  }
  R.pull = pull;
})();
`;

// ---------- בתוך הדף: הנהג וההולך (מקלדת אמיתית דרך window.kbd) ----------
const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
  const CODE = ${JSON.stringify(CODE)};
  const set = async (k, v) => { if (keys[k] !== v) { keys[k] = v; await window.kbd(CODE[k], v); } };
  const off = async () => { for (const k in keys) await set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  const camYaw = () => { const c = T.api('render').camera(); if (!c || !c.matrixWorld) return P.position().heading; const e = c.matrixWorld.elements; return Math.atan2(-e[8], e[10]); };
  // עצירה מלאה (בלם עד 0, בלי להתחיל לנסוע אחורה)
  async function stop(max) {
    let n = 0;
    while (n < (max || 600)) {
      const vid = P.vehicle(); const v = vid && V.get(vid);
      if (!v || Math.abs(v.speed || 0) < 0.4) break;
      await set('up', false); await set('down', (v.speed || 0) > 0); await set('up', (v.speed || 0) < -0.4);
      T.step(10); n += 10;
    }
    await off();
    return n;
  }
  // הליכה אמיתית ברגל (W/A/S/D יחסית למצלמה, Shift לריצה) עד r מטרים מהנקודה
  async function walk(tx, tz, o) {
    o = o || {};
    const R = o.r || 1.6, N = o.N || 6;
    let ticks = 0, best = 1e9, still = 0, why = 'max';
    const p0 = P.position();
    const k0 = key(M.active());
    while (ticks < (o.max || 60 * 90)) {
      const p = P.position();
      const d = Math.hypot(tx - p.x, tz - p.z);
      if (d < R) { why = 'end'; break; }
      if (P.vehicle()) { why = 'vehicle'; break; }
      if (!o.anyStep && key(M.active()) !== k0) { why = 'step'; break; }
      if (!P.controlEnabled()) { await off(); T.step(N); ticks += N; continue; }
      if (d < best - 0.3) { best = d; still = 0; } else still += N;
      const want = Math.atan2(tx - p.x, -(tz - p.z));
      let rel = wrap(want - camYaw());
      // תקועים (קיר/רכב) — עוקפים הצידה לרגע
      if (still > 90) rel = wrap(rel + (Math.floor(ticks / 120) % 2 ? 1.2 : -1.2));
      if (still > 400) { why = 'stuck'; break; }
      const sec = Math.round(rel / (Math.PI / 4));
      await set('up', Math.abs(sec) <= 1); await set('down', Math.abs(sec) >= 3);
      await set('right', sec >= 1 && sec <= 3); await set('left', sec <= -1 && sec >= -3);
      await set('boost', d > 12 && o.run !== false);
      T.step(N); ticks += N;
    }
    await off();
    const p = P.position();
    return { why, ticks, d: Math.hypot(tx - p.x, tz - p.z), walked: Math.hypot(p.x - p0.x, p.z - p0.z) };
  }
  // נהיגה לאורך path (מקלדת) עד שהמצב של המשימה משתנה / הגעה / תקיעה
  async function drive(pts, o) {
    o = o || {};
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, maxK = 0, unstuck = 0, revs = 0, wait = 0;
    const trail = [];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    // צעדים לפריים: במכונה עמוסה כל פריים של SwiftShader יקר (0.3–0.6 שנ') — בקו ישר ומהר 15 (4 החלטות לשנייה), בפניות ובאיטי 8
    let N = o.N || 10;
    const rt0 = performance.now();
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) break;
      if (!P.controlEnabled()) { await off(); T.step(N); ticks += N; wait += N; const a = M.active(); if (key(a) !== k0) return { why: 'step', ticks, s, total, maxK, unstuck, trail, wait }; continue; }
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
      if (!o.N) N = spd > 9 && curv < 0.3 && left > 80 && !rev ? 15 : 8;
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1) vmax = 0;
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (ticks % 600 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round(s), Math.round((v.damage || 0) * 100)]);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      // אחרי 3 ניסיונות אחורה — חילוץ (12 מ' קדימה על המסלול); נספר ומדווח
      if (revs >= 3 && !o.noUnstuck) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('down', true); await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false);
      } else {
        await set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        await set('up', spd < vmax);
        await set('left', err < -0.06); await set('right', err > 0.06);
        await set('handbrake', false);
      }
      T.step(N);
      ticks += N;
      const a = M.active();
      if (key(a) !== k0) { await off(); return { why: 'step', ticks, s, total, maxK, unstuck, trail, wait, ms: Math.round(performance.now() - rt0) }; }
      if (o.untilFn && window[o.untilFn] && window[o.untilFn]()) { await off(); return { why: 'until', ticks, s, total, maxK, unstuck, trail, wait }; }
      if (vmax === 0 && spd < 1.5) { await off(); return { why: 'end', ticks, s, total, maxK, unstuck, trail, wait }; }
    }
    await off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck, trail, wait };
  }
  return { drive, walk, stop, off, key, camYaw };
})();
`;

export async function openGame({ dist, query = '?test&rstill&keys&nosave', w = 192, h = 108, headed = false } = {}) {
  const server = await serve(path.resolve(dist), 0);
  const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 240000 });
  const loadS = (Date.now() - t0) / 1000;
  const state = await page.evaluate(() => document.body.dataset.state);
  if (query.includes('test')) {
    await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
    await page.addScriptTag({ content: REC });
    await page.addScriptTag({ content: BOT });
  }
  const ev = (fn, a) => page.evaluate(fn, a);
  const g = {
    page, browser, server, errors, loadS, state, ev,
    step: (n) => ev((n) => { window.__TC3D.step(n); }, n),
    // מקש בודד (F, G, 1…) — לחיצה ושחרור, ואז צעד כדי שהמשחק יקלוט
    async press(code, steps = 2) { await page.keyboard.down(code); await page.keyboard.up(code); if (steps) await g.step(steps); },
    st: () => ev(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null;
      const S = T.state();
      return { tick: S.tick, tod: S.tod, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading, kmh: p.kmh || 0 }, vid, vtype: v ? v.type : null, dmg: v ? v.damage : 0, money: T.api('economy').money(), retry: S.missions.retry, mstate: S.missions, ui: S.ui, ctl: P.controlEnabled(), mode: P.mode() };
    }),
    rec: () => ev(() => { const R = window.__rec; return { log: R.log, msgs: R.msgs, toasts: R.toasts, choices: R.choices, overlaps: R.overlaps, subMiss: R.subMiss, lost: R.lost, tick: R.tick }; }),
    async shot(file, { w2 = 960, h2 = 540 } = {}) {
      await page.setViewportSize({ width: w2, height: h2 });
      await ev(() => { window.__TC3D.render(); window.__TC3D.render(); });
      await page.screenshot({ path: file });
      await page.setViewportSize({ width: w, height: h });
      await ev(() => window.__TC3D.render());
    },
    async close() { await browser.close(); await server.close(); },
  };
  return g;
}

// מסלול על הכבישים (כמו ה-GPS) — [[x,z], …]
export function roadPath(net, a, b) {
  const r = net.route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

export const fmt = (secs) => `${Math.floor(secs / 60)}:${String(Math.round(secs) % 60).padStart(2, '0')}`;

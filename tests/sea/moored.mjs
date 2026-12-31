#!/usr/bin/env node
// כל סירה חונה בעולם (r6-moored), במקשים אמיתיים (page.keyboard): עומדים על הרציף לידה, E, והסירה הציורית מתחלפת באותו צעד בסירה
// אמיתית — אותו מקום, כיוון, מידות וצבע; ואז W/S/A/D החוצה עד 30 מ' מהמקום, כשהרציפים והסירות השכנות עוצרים אותה.
// ואחר כך: חזרה וירידה לרציף, שמירה וטעינה באמצע שיט, המקום מתמלא רק מרחוק, סירת השכרה, ומשימה.
// node tests/sea/moored.mjs [--only table,boats,back,save,refill,rental,mission] [--area mar|palm|villa] [--id mar12,palmF] [--part 0/3] [--shots <dir>] [--q low] · TC3D_DIST
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const only = arg('only', 'table,boats,back,save,refill,rental,mission').split(','), shots = arg('shots', ''), area = arg('area', ''), ids = arg('id', '') ? arg('id', '').split(',') : null;
let bad = 0, n = 0;
const ok = (t, c, i = '') => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''}`); return !!c; };

// r7-villas: טבלת הסירות של הווילות (בלי דפדפן) — לפי ערך הבית, ושום שתי סירות לא אותו דגם באותו צבע
if (only.includes('table')) {
  const { VILLA_BOATS } = await import('../../src/shared/villa_boats.js'), { villaValue } = await import('../../src/shared/villa_value.js');
  const { BY_VTYPE } = await import('../../src/systems/boats/catalog.js'), { palmPlan } = await import('../../src/shared/palm.js');
  const main = VILLA_BOATS.filter((r) => !r[0].endsWith('b')), docks = palmPlan().docks.length;
  ok(`סירה בכל מזח של וילה: ${main.length}/${docks}`, main.length === docks);
  const combos = new Set(VILLA_BOATS.map((r) => r[2] + r[3] + r[4]));
  ok(`אין שתי סירות מאותו דגם ובאותו צבע: ${combos.size}/${VILLA_BOATS.length}`, combos.size === VILLA_BOATS.length, `${new Set(VILLA_BOATS.map((r) => r[2])).size} דגמים`);
  const avg = [2, 3, 4, 5].map((t) => { const L = main.filter((r) => villaValue(r[1]).tier === t); return Math.round(L.reduce((n, r) => n + BY_VTYPE[r[2]].price, 0) / L.length); });
  ok('בית יקר יותר — סירה יקרה יותר (מחיר ממוצע לדרגה 2–5)', avg.every((v, i) => !i || v > avg[i - 1]), avg);
  const palaces = main.filter((r) => villaValue(r[1]).tier === 5);
  ok('ליד כל ארמון יאכטה ואופנוע ים', palaces.every((r) => BY_VTYPE[r[2]].type === 'yacht' && VILLA_BOATS.some((q) => q[0] === r[0] + 'b' && BY_VTYPE[q[2]].type === 'jet')), `${palaces.length} ארמונות`);
}
if (only.length === 1 && only[0] === 'table') { console.log(`${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0); }

const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: shots ? { width: 1280, height: 720 } : { width: 160, height: 90 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /מערכת|נכשל/.test(m.text()))) errs.push(m.text().slice(0, 300)); });
await page.goto(`${server.url}?test&keys&nosave&tod=${arg('tod', '12')}&rq=${arg('q', 'low')}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
const ev = (f, a) => page.evaluate(f, a);
const step = (k) => ev((q) => { const T = window.__TC3D; for (let i = 0; i < q; i += 30) T.stepOnly(Math.min(30, q - i)); }, k);
const frame = () => ev(() => { window.__TC3D.step(1); });
const down = new Set();
const keys = async (want) => { for (const k of [...down]) if (!want.includes(k)) { await page.keyboard.up(k); down.delete(k); } for (const k of want) if (!down.has(k)) { await page.keyboard.down(k); down.add(k); } };
const tap = async (code, k = 2) => { await page.keyboard.down(code); await step(k); await page.keyboard.up(code); await step(2); };
const st = () => ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), vid = P.vehicle(), v = vid && T.api('vehicles').get(vid); return { mode: P.mode(), x: p.x, y: p.y, z: p.z, h: p.heading, v: p.speed, vid, type: v ? v.type : null }; });
const shot = async (name) => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await frame(); await page.waitForTimeout(250); await frame(); await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 82 }); };

// בדף: איפה עומדים ליד סירה, והדרך החוצה (A* על מים פנויים — יבשה, רציפים וסירות קשורות)
await ev(() => {
  const T = window.__TC3D, W = T.api('world');
  const D = (s, x, z) => { const c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dz = z - s.z; return Math.hypot(Math.max(0, Math.abs(dx * c + dz * n) - s.B / 2), Math.max(0, Math.abs(-dx * n + dz * c) - s.L / 2)); };
  const G = (x, z) => { const a = W.raycastGround(x, z), b = W.deckAt(x, z); return Math.max(Number.isFinite(a) ? a : -9, b == null ? -9 : b); };
  window.__M = {
    G,
    D, slot: (id) => { const s = T.api('moored').list().find((q) => q.id === id); return s && { ...s, h: s.heading }; },
    stand(id) {
      const s = this.slot(id); let best = null, seen = 1e9;
      for (let r = 0.3; r < 3.2; r += 0.3) for (let k = 0; k < 72; k++) {
        const a = (k / 72) * Math.PI * 2, R = Math.hypot(s.L, s.B) / 2 + 3; void R;
        for (let u = -1; u <= 1; u += 0.25) {
          const c = Math.cos(s.h), n = Math.sin(s.h), lz = (u * s.L) / 2, x = s.x - lz * n + Math.cos(a) * (s.B / 2 + r) + (Math.abs(u) === 1 ? 0 : 0), z = s.z + lz * c + Math.sin(a) * (s.B / 2 + r), d = D(s, x, z);
          if (d < 0.2 || d > 2.2) continue;
          let y = -9; { const g = G(x, z); if (g > 0.4 && g < 2.4) y = g; }
          if (y < 0.4) continue;
          const near = Math.min(...T.api('moored').list().filter((q) => q.id !== id && q.on && Math.abs(q.x - x) < 30 && Math.abs(q.z - z) < 30).map((q) => D({ ...q, h: q.heading }, x, z)), 9);
          if (near <= d + 0.15) continue; // כאן הקרובה היא השכנה
          if (d < seen) { seen = d; best = { x, z, y, d, h: Math.atan2(s.x - x, -(s.z - z)) }; }
        }
      }
      return best;
    },
    way(id) {
      const s = this.slot(id), L = T.api('moored').list().filter((q) => q.id !== id && q.on && Math.hypot(q.x - s.x, q.z - s.z) < 75).map((q) => ({ ...q, h: q.heading }));
      const N = 131, o = [s.x - 65, s.z - 65], F = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = o[0] + i, z = o[1] + j; let c = 9;
        for (const q of L) c = Math.min(c, D(q, x, z));
        if (c > 0) for (const [a, b] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [2.8, 0], [-2.8, 0], [0, 2.8], [0, -2.8]]) { const wet = W.heightAt(x + a, z + b) < -0.9 && !(G(x + a, z + b) > 0.3); if (!wet) c = Math.min(c, Math.hypot(a, b)); }
        F[j * N + i] = c;
      }
      const need = Math.min(s.B / 2 + 0.4, 2.7), tries = [];
      const free = (k, i, j) => { const q = D(s, o[0] + i, o[1] + j); return F[k] >= (q < s.L ? Math.min(need, Math.max(1.1, s.B / 2 - 0.3)) : need); }; // ליד המקום עצמו הסירה צמודה לרציף
      this.see = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 1; i <= n; i++) { const a = Math.round(x0 + ((x1 - x0) * i) / n - o[0]), b = Math.round(z0 + ((z1 - z0) * i) / n - o[1]); if (a < 0 || b < 0 || a >= N || b >= N || (F[b * N + a] < Math.max(1.1, s.B / 2 - 0.3) && D(s, o[0] + a, o[1] + b) >= 1)) return false; } return true; };
      // יוצאים ישר — עם החרטום או עם הירכתיים, מה שפנוי — ורק אחר כך פונים (סירה לא זזה הצידה)
      for (const d of [1, -1]) {
      // ישר עד שיש מקום גם לירכתיים (בפנייה הן נעות אל הרציף)
      let r0 = d * (s.L / 2 + 2.5); for (let q = s.L / 2 + 2.5; q < s.L / 2 + 16; q += 1) { const a = Math.round(65 + Math.sin(s.h) * q * d), b = Math.round(65 - Math.cos(s.h) * q * d), f = F[b * N + a]; if (f < 1.1) break; r0 = d * q; if (f >= Math.min(need + 1.4, 2.7)) break; }
      const i0 = Math.round(65 + Math.sin(s.h) * r0), j0 = Math.round(65 - Math.cos(s.h) * r0), S0 = j0 * N + i0;
      if (F[S0] < Math.max(1.1, s.B / 2 - 0.3) || !this.see(s.x, s.z, o[0] + i0, o[1] + j0)) continue;
      const g = new Float32Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1), open = [[0, S0]]; g[S0] = 0; let end = -1;
      while (open.length) {
        let b = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i;
        const [d, k] = open[b]; open[b] = open[open.length - 1]; open.pop(); if (d > g[k] + 1e-3) continue;
        const i = k % N, j = (k / N) | 0; if (Math.hypot(i - 65, j - 65) > 40 && F[k] >= Math.min(need + 1, 2.7)) { end = k; break; }
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { if (!a && !c) continue; const ii = i + a, jj = j + c; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const q = jj * N + ii; if (!free(q, ii, jj)) continue; const w = Math.hypot(a, c) * (1 + 3 * Math.max(0, 5 - F[q]) / 5); if (g[k] + w < g[q]) { g[q] = g[k] + w; prev[q] = k; open.push([g[q], q]); } }
      }
      if (end < 0) continue;
      const out = []; for (let k = end; k >= 0; k = prev[k]) out.unshift([o[0] + (k % N), o[1] + ((k / N) | 0)]);
      for (let q = Math.floor(Math.abs(r0)); q >= 0; q--) out.unshift([s.x + Math.sin(s.h) * q * d, s.z - Math.cos(s.h) * q * d]);
      tries.push([g[end], out]);
      }
      tries.sort((a, b) => a[0] - b[0]);
      return tries.length ? tries[0][1] : null;
    },
  };
});
const area0 = { mar: [900, 1050], palm: null, villa: null };
void area0;
const goto = async (x, z, h, y) => { await ev(([a, b, c, d]) => { const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'foot') { const v = P.vehicle(); T.api('vehicles').teleport(v, { x: 2000, z: 2000, heading: 0 }); P.exit(true); T.api('vehicles').despawn(v); } P.teleport(a, b, c, d); T.stepOnly(20); }, [x, z, h, y]); };
// טעינת האי (הווילות נרשמות כשמתקרבים)
const PALM = await ev(() => { const L = window.__TC3D.api('moored').list().find((s) => s.id === 'palm0'); return L ? [L.x, L.z] : null; });
if (PALM && area !== 'mar') {
  await goto(PALM[0], PALM[1], 0);
  for (let i = 0; i < 60; i++) { await frame(); await page.waitForTimeout(60); if (await ev(() => window.__TC3D.api('moored').list().some((s) => /^villa/.test(s.id)))) break; }
}
let list = await ev(() => window.__TC3D.api('moored').list());
list = list.filter((s) => (!area || s.id.startsWith(area)) && (!ids || ids.includes(s.id)));
const [pi, pn] = arg('part', '0/1').split('/').map(Number); // חלק מהסירות — כמה ריצות במקביל
if (pn > 1) list = list.filter((s, i) => i % pn === pi);
const cnt = (k) => list.filter((s) => s.id.startsWith(k)).length;
console.log(`סירות חונות: ${list.length} (מרינה ${cnt('mar')}, מעגן המלון ${cnt('palm')}, וילות ${cnt('villa')})`);

// עומדים, E, ובודקים את החילוף
async function board(id) {
  const p = await ev((i) => window.__M.stand(i), id);
  if (!p) return { why: 'אין איפה לעמוד ליד הסירה' };
  await goto(p.x, p.z, p.h, p.y); await step(8);
  for (let i = 0; i < 60; i++) { if (await ev((i) => { const T = window.__TC3D, s = T.api('moored').list().find((q) => q.id === i); return !!T.api('vehicles').boatGeo(s.type.split('@')[0], null); }, id)) break; await page.waitForTimeout(50); }
  const pre = await ev((i) => { const T = window.__TC3D, s = window.__M.slot(i), h = document.querySelector('.act-prompt, .ap, [class*=prompt]'); return { s, hint: h ? h.textContent : '', n: T.api('vehicles').list().length }; }, id);
  const a = await st();
  await page.keyboard.down('KeyE'); await step(1);
  const b = await ev((i) => { const T = window.__TC3D, P = T.api('player'), vid = P.vehicle(), v = vid && T.api('vehicles').get(vid), s = T.api('moored').list().find((q) => q.id === i), sp = v && T.api('vehicles').spec(v.type); return { mode: P.mode(), v, on: s.on, len: sp && sp.len, w: sp && sp.w, color: v && T.api('vehicles').saveState(vid).color }; }, id);
  await page.keyboard.up('KeyE'); await step(2);
  if (b.mode !== 'drive' || !b.v) return { why: `E לא העלה (${b.mode}, עומד ${a.x.toFixed(1)},${a.z.toFixed(1)} גובה ${a.y.toFixed(2)})`, pre };
  const s = pre.s, gap = Math.hypot(b.v.x - s.x, b.v.z - s.z), turn = Math.abs(Math.atan2(Math.sin(b.v.heading - s.heading), Math.cos(b.v.heading - s.heading)));
  if (b.on) return { why: 'הסירה הציורית נשארה', pre };
  if (gap > 0.3 || turn > 0.05) return { why: `קפצה ${gap.toFixed(2)} מ', ${turn.toFixed(2)} רד'`, pre };
  if (Math.abs(b.len - s.L) > 0.5 || Math.abs(b.w - s.B) > 0.3) return { why: `מידות ${b.len}×${b.w} במקום ${s.L}×${s.B}`, pre };
  return { pre, vid: b.v.id, type: b.v.type };
}
// שטים 30 מ' מהמקום לאורך הדרך הפנויה. ההחלטה איזה מקש ללחוץ — בדף (צעד כל 12 צעדי סימולציה); הלחיצה עצמה — page.keyboard
async function sail(id, goal = 30, max = 4800) {
  const go = await ev(([id, goal, max]) => {
    const T = window.__TC3D, P = T.api('player'), s = window.__M.slot(id), W = window.__M.way(id);
    if (!W) return false;
    let back = null, still = 0, flip = 0, far = 0, t = 0;
    const cls = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    window.__SAIL = (now) => { // מריץ עד שצריך להחליף מקשים; מחזיר { want } או { done } / { why }
      for (; t < max; t += 12) {
        const p = P.position(), d = Math.hypot(p.x - s.x, p.z - s.z); far = Math.max(far, d);
        if (d >= goal) return { done: true, t: t / 60 };
        let k = 0, kd = 1e9; W.forEach((q, i) => { const e = Math.hypot(q[0] - p.x, q[1] - p.z); if (e < kd) { kd = e; k = i; } });
        const look = Math.max(6, s.L * 0.8); let j = k; while (j < W.length - 1 && Math.hypot(W[j][0] - p.x, W[j][1] - p.z) < look && (Math.hypot(W[j][0] - p.x, W[j][1] - p.z) < 3 || window.__M.see(p.x, p.z, W[j + 1][0], W[j + 1][1]))) j++; // לא חותכים פינה דרך רציף
        const a = Math.atan2(W[j][0] - p.x, -(W[j][1] - p.z)), e = cls(a - p.heading);
        if (back == null) back = Math.abs(e) > 1.9;
        else if (flip > 0) flip -= 12; else if (back && (Math.abs(e) < 0.6 || (d > s.L + 3 && Math.abs(e) < 2))) back = false; // קודם יוצאים מהמקום עם החרטום פנוי, ואז פונים else if (!back && Math.abs(e) > 2.4) back = true;
        if (Math.abs(p.speed) < 0.12) still += 12; else still = 0;
        if (still > 150) { back = !back; flip = back ? 260 : 120; still = 0; }
        const er = back && flip <= 0 ? cls(a - p.heading - Math.PI) : e, dir = back ? -er : er, // בנסיגה מתקיעה מסובבים את החרטום אל הדרך
          j2 = Math.min(W.length - 1, j + 12), bend = Math.abs(cls(Math.atan2(W[j2][0] - W[j][0], -(W[j2][1] - W[j][1])) - a)), on = (k) => now.includes(k), want = [];
        const lim = Math.abs(er) > 0.4 || bend > 0.5 ? 2.2 : 5, go = back ? 'KeyS' : 'KeyW';
        if (Math.abs(p.speed) < (on(go) ? lim + 0.8 : lim - 0.8)) want.push(go);
        const w = dir > 0 ? 'KeyD' : 'KeyA'; if (Math.abs(er) > (on(w) ? 0.05 : 0.15)) want.push(w);
        if (want.length !== now.length || want.some((k) => !on(k))) return { want };
        T.stepOnly(12);
      }
      return { why: `נתקעה — הגיעה רק ${far.toFixed(1)} מ' (${W.length} נקודות)` };
    };
    return true;
  }, [id, goal, max]);
  if (!go) return { why: 'אין דרך פנויה החוצה' };
  for (;;) {
    const r = await ev((now) => { const q = window.__SAIL(now); return q; }, [...down]);
    if (r.want) { await keys(r.want); await step(12); continue; }
    await keys([]); return r;
  }
}

if (only.includes('boats')) {
  const res = {}, fail = []; let hints = 0, tMax = 0;
  for (const s of list) {
    const k = s.id.match(/^[a-z]+/)[0], r = res[k] || (res[k] = { all: 0, on: 0, out: 0 }); r.all++;
    const t0 = Date.now(), b = await board(s.id), t1 = Date.now();
    if (b.pre && /לעלות על/.test(b.pre.hint)) hints++;
    if (b.why) { fail.push(`${s.id} ${s.type}: ${b.why}`); console.log('  ✗ ' + fail[fail.length - 1]); } else {
      r.on++;
      const q = await sail(s.id);
      if (q.why) { fail.push(`${s.id} ${s.type} ${s.L.toFixed(1)}×${s.B.toFixed(1)}: ${q.why}`); console.log('  ✗ ' + fail[fail.length - 1]); } else { r.out++; tMax = Math.max(tMax, q.t); }
    }
    const t2 = Date.now(); await goto(2000, 2000, 0); await step(40); // רחוק — המקום מתמלא
    if (process.env.TIMES) console.log(s.id, s.type, 'עלייה', t1 - t0, 'שיט', t2 - t1, 'חזרה', Date.now() - t2);
  }
  for (const [k, r] of Object.entries(res)) ok(`${{ mar: 'המרינה', palm: 'מעגן המלון', villa: 'הווילות' }[k]}: עלו על ${r.on}/${r.all}, שטו 30 מ' החוצה ${r.out}/${r.all}`, r.out === r.all);
  ok(`ההנחיה "E — לעלות על…" הופיעה ליד ${hints}/${list.length}`, hints === list.length, `הארוכה: ${tMax.toFixed(0)} שנ'`);
}
const one = list.find((s) => /^mar/.test(s.id) && /m800|m600|f600/.test(s.type)) || list[0];
if (only.includes('back') && one) {
  const b = await board(one.id); ok('עולים על סירה במרינה', !b.why, b.why || one.type);
  await keys(['KeyS']); await step(110); await keys([]); await step(60);
  for (let i = 0; i < 260; i++) { const p = await st(), s = one, e = Math.hypot(p.x - s.x, p.z - s.z); if (e < 0.9) break; await keys(Math.abs(p.v) < Math.max(1, e * 0.3) ? ['KeyW'] : []); await step(12); }
  await keys([]); await step(90);
  const v0 = (await st()).vid; await tap('KeyE'); await step(30); let p = await st();
  ok('חוזרים לרציף ו-E מוריד עליו', p.mode === 'foot' && p.y > 1, { mode: p.mode, y: +p.y.toFixed(2) });
  await step(600); const q = await ev(() => { const T = window.__TC3D; return T.api('vehicles').list().filter((v) => /^boat_/.test(v.type)).map((v) => [v.x, v.z, !!T.api('vehicles').moored(v.id)]); }); p = await st();
  ok('הסירה נשארת קשורה לידו ולא נסחפת', q.length === 1 && q[0][2] && Math.hypot(q[0][0] - p.x, q[0][1] - p.z) < 12, q[0]);
  await tap('KeyE'); await step(5); p = await st(); ok('E מעלה עליה שוב', p.mode === 'drive' && p.vid === v0, p.type);
}
if (only.includes('save') && one) {
  await goto(2000, 2000, 0); await step(40);
  const id = (list.find((s) => /^mar/.test(s.id) && /y60|s720/.test(s.type)) || one).id;
  const b = await board(id); if (!b.why) await sail(id, 45);
  const a = await st(); const col = await ev((v) => window.__TC3D.api('vehicles').saveState(v), a.vid);
  await ev(async () => { const T = window.__TC3D; await T.save('test'); }); await goto(2000, 2000, 0); await step(60);
  await ev(async () => { await window.__TC3D.load('test'); }); await step(40);
  const c = await st(), cs = await ev((v) => window.__TC3D.api('vehicles').saveState(v), c.vid), on = await ev((i) => window.__TC3D.api('moored').list().find((s) => s.id === i).on, id);
  ok('שמירה וטעינה באמצע שיט: אותה סירה, אותו גודל וצבע, במים', c.mode === 'drive' && c.type === a.type && cs.color === col.color && Math.hypot(c.x - a.x, c.z - a.z) < 6, { type: c.type, d: +Math.hypot(c.x - a.x, c.z - a.z).toFixed(1), ...(c.type ? {} : { id, before: a.type, why: b.why }) });
  ok('אחרי הטעינה המקום שלה במרינה עדיין ריק', on === false);
}
if (only.includes('refill') && one) {
  await goto(2000, 2000, 0); await step(60);
  const s = list.find((q) => /^mar/.test(q.id) && /f740|m600/.test(q.type)) || one, b = await board(s.id); if (!b.why) await sail(s.id, 30);
  const on = () => ev((i) => window.__TC3D.api('moored').list().find((q) => q.id === i).on, s.id), v = (await st()).vid;
  const free = await ev(([x, z]) => window.__TC3D.api('traffic').boatAt(x, z), [s.x, s.z]);
  ok('המקום פנוי לחכה כל עוד הסירה איננה', free === false);
  await step(120); ok('כשהשחקן קרוב המקום נשאר ריק', (await on()) === false);
  await ev((q) => window.__TC3D.api('vehicles').teleport(q, { x: 200, z: 1400, heading: 0 }), v); await step(90);
  // (r8-bikes) הבעלים: המקום שממנו נלקחה נשאר ריק כל עוד הסירה קיימת, גם מרחוק
  ok('כשהשחקן רחוק והסירה אצלו — המקום נשאר ריק', (await on()) === false && (await st()).vid === v);
  await goto(2000, 2000, 0); await step(120); // goto מוציא אותו מהסירה ומסלק אותה
  ok('הסירה כבר לא קיימת והשחקן רחוק — המקום מתמלא', (await on()) === true);
}
if (only.includes('rental')) {
  await goto(842, 1139, -Math.PI / 2, 1.7); await step(240);
  const r = await ev(() => { const V = window.__TC3D.api('vehicles'); return V.list().filter((v) => V.isLocked(v.id)).map((v) => ({ ...v, L: V.spec(v.type).len, B: V.spec(v.type).w })); });
  let said = 0; for (const b of r) {
    const q = await ev((s) => { let best = null; for (let x = s.x - 8; x < s.x + 8; x += 0.4) for (let z = s.z - 8; z < s.z + 8; z += 0.4) { const d = window.__M.D({ x: s.x, z: s.z, h: s.heading, L: s.L, B: s.B }, x, z), y = window.__M.G(x, z); if (y > 1 && d < 2.2 && d > 0.2 && (!best || d < best.d)) best = { x, z, y, d }; } return best; }, b);
    if (!q) continue; await goto(q.x, q.z, 0, q.y); await tap('KeyE'); await frame();
    const p = await st(), t = await ev(() => document.body.innerText); if (p.mode === 'foot' && /להשכרה|סירת המבחן/.test(t)) said++; else console.log('  ', b.type, p.mode);
  }
  ok('E ליד סירות מועדון השייט אומר מה צריך, ולא עולים', r.length > 0 && said === r.length, `${said}/${r.length}`);
}
if (only.includes('mission') && one) {
  await goto(2000, 2000, 0); await step(60);
  // סירה של משימה ליד הרציף קודמת לסירה חונה קרובה יותר, והציור שהיא עומדת עליו מתפנה
  const p = await ev((i) => window.__M.stand(i), one.id), s = one;
  await goto(p.x, p.z, p.h, p.y);
  const m = await ev(([x, z, h]) => window.__TC3D.api('vehicles').spawn('motorboat', { x, z, heading: h }, { driver: 'none' }), [s.x + 4.2, s.z, s.heading]); await step(90);
  const hid = await ev(([x, z]) => window.__TC3D.api('moored').list().filter((q) => Math.hypot(q.x - x, q.z - z) < 3 && q.on).length, [s.x + 4.2, s.z]);
  await tap('KeyE'); await step(5); const a = await st(); ok('סירה של משימה קודמת לסירה חונה', a.vid === m && hid === 0, { type: a.type, on: hid });
  await goto(2000, 2000, 0); await step(60);
  // באמצע משימה: כמו מכונית חונה — עולים, המשימה ממשיכה, בלי משטרה
  const id = await ev(() => { const M = window.__TC3D.api('missions'); if (!M.active()) { const a = (M.available() || [])[0]; M.start((a && a.id) || a || 'm01'); } window.__TC3D.stepOnly(60); return (M.active() || {}).id || null; });
  const s2 = list.find((q) => q.id !== one.id && /^mar/.test(q.id) && /f600|m650/.test(q.type)), b = await board(s2.id); await keys(['KeyS']); await step(120); await keys([]);
  const q = await ev(() => { const T = window.__TC3D; return { m: (T.api('missions').active() || {}).id || null, stars: T.api('police').wanted(), mode: T.api('player').mode() }; });
  ok('באמצע משימה עולים ושטים, המשימה ממשיכה, בלי משטרה', !b.why && !!id && q.m === id && q.mode === 'drive' && !(q.stars && (q.stars.level ?? q.stars)), { id, ...q, why: b.why });
}
if (errs.length) console.log(errs.slice(0, 6).join('\n'));
ok('בלי שגיאות', !errs.length && !(await ev(() => Object.values(window.__TC3D.errors()).flat().length)), errs.slice(0, 4).join(' | ') || JSON.stringify(await ev(() => window.__TC3D.errors())).slice(0, 300));
console.log(`${n - bad}/${n} עברו`);
await browser.close(); server.close && server.close();
process.exit(bad ? 1 : 0);

// [r7-ch3, מסלול] עזרים משותפים לתסריטי פרק 3 (tests/chapters/ch3.mjs ו-flow_*.mjs):
// דפדפן SwiftShader עם dist של ה-worktree הזה, ומצב בדיקה עם מקלדת אמיתית (?test&rstill&keys).
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const GL_ARGS = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];

export function build() {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) process.exit(1);
}

// פותח את המשחק. q — מחרוזת השאילתה (למשל '?test&rstill&keys&nosave&seed=3'). מחזיר {page, errors, close, server, browser}
export async function openGame(q, { w = 480, h = 270, headed = false, init = null } = {}) {
  const server = await serve(path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ headless: !headed, args: GL_ARGS });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  if (init) await page.addInitScript(init.fn, init.arg);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const loadS = (Date.now() - t0) / 1000;
  const close = async () => { try { await browser.close(); } catch {} try { await server.close(); } catch {} };
  return { page, errors, close, server, browser, loadS };
}

export const mkdir = (d) => fs.mkdirSync(d, { recursive: true });
export const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;

// ---------- הנהג בתוך הדף (מקלדת אמיתית דרך window.kbd → page.keyboard) ----------
// התקנה: await installBot(page). drive(pts, o) — נהיגה לאורך [[x,z]…] עד שמצב המשימה משתנה / הגעה / תקיעה.
// o: speed (מ'/ש'), race (לא עוצרים בסוף), boost (ניטרו בקטעים ישרים), stopShort, slowEnd, max (צעדים), noUnstuck, rec, ignoreStep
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
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, maxK = 0, unstuck = 0, revs = 0, revTotal = 0;
    const trail = [], speeds = [];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = o.N || 5;
    const rt0 = performance.now();
    const res = (why, extra) => ({ why, ticks, s: Math.round(s), total: Math.round(total), maxK, unstuck, revs: revTotal, trail, speeds, ms: Math.round(performance.now() - rt0), jumps: o.jumps || [], still: o.still || 0, ...(extra || {}) });
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) { await off(); return res('novehicle'); }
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
      const err = wrap(Math.atan2(tp[0] - v.x, -(tp[1] - v.z)) - v.heading);
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      const curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      if (!o.race) vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (o.rec) speeds.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6)]);
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (ticks % 600 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round(s)]);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; revTotal++; }
      if (revs >= 3 && o.noUnstuck) { await off(); return res('stuck'); }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('down', true); await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false); await set('boost', false);
      } else {
        await set('down', vmax === 0 ? spd > 0.3 : spd > vmax + 2);
        await set('up', spd < vmax);
        await set('left', err < -0.06); await set('right', err > 0.06);
        await set('handbrake', false);
        await set('boost', !!o.boost && curv < 0.2 && Math.abs(err) < 0.15 && spd < vmax - 1);
      }
      T.step(N);
      ticks += N;
      const a = M.active();
      // מעקב אחרי המטרה (מרדף): קפיצה של יותר מ-8 מ' ב-N צעדים = טלפורט; עמידה במקום
      if (o.watchTarget && a && a.target) {
        const tg = a.target, pv = V.get(P.vehicle());
        if (o._tp) { const j = Math.hypot(tg.x - o._tp.x, tg.z - o._tp.z); if (j > 8) (o.jumps = o.jumps || []).push([Math.round(j), pv ? Math.round(Math.hypot(tg.x - pv.x, tg.z - pv.z)) : -1, Math.round(tg.x), Math.round(tg.z)]); if (j < 0.05 * N) o.still = (o.still || 0) + N; }
        o._tp = { x: tg.x, z: tg.z };
      }
      if (!o.ignoreStep && key(a) !== k0) { await off(); return res('step'); }
      if (o.untilFn && window[o.untilFn] && window[o.untilFn](v)) { await off(); return res('until'); }
      if (vmax === 0 && spd < 1.5) { await off(); return res('end'); }
      if (o.race && left < 3) { if (!o.keepKeys) await off(); return res('end'); }
    }
    await off();
    return res('timeout');
  }
  return { drive, off, key, set };
})();
`;
export async function installBot(page) {
  await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
  await page.addScriptTag({ content: BOT });
}

// [r7-ch3, סוכן 4 — המראה] עזרים לתסריטי look_*: הגשת dist של ה-worktree, Chromium עם SwiftShader, צילומים ל-/tmp/ch3/look,
// רישום כל הטקסט שעל המסך (מטרה, הכרזה, toast, כתובית, דיבורית, כרטיס שיחה, התראה, חלון בחירה) עם זמן אמת וזמן משחק,
// והנהג של הבוט (עותק של tests/qa/r5/chapters.mjs — מקשים אמיתיים דרך window.kbd).
// שימוש: אין כאן תסריט להרצה — רק import מ-look_bot.mjs / look_sync.mjs / look_play.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const OUT = process.env.LOOK_OUT || '/tmp/ch3/look';
fs.mkdirSync(OUT, { recursive: true });

export async function openGame(q, { w = 640, h = 360, dpr = 1, init = null } = {}) {
  const server = await serve(path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const errors = [], warns = [];
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error') errors.push(t.slice(0, 300));
    else if (m.type() === 'warning' && !/GL Driver|KHR_parallel|GPU stall|swiftshader|WebGL/i.test(t)) warns.push(t.slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (init) await page.addInitScript(init.fn, init.arg);
  await page.addInitScript(UI_WATCH);
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const loadS = (Date.now() - t0) / 1000;
  const close = async () => { try { await browser.close(); } catch { /* */ } try { await server.close(); } catch { /* */ } };
  return { page, browser, server, errors, warns, loadS, close };
}

// צילום: מגדילים ל-960×540 (או W×H), מציירים (ב-rstill), מצלמים, ומחזירים לגודל העבודה
export function shooter(page, { test = true, w = 640, h = 360 } = {}) {
  const taken = [];
  return {
    taken,
    async shot(name, { W = 960, H = 540 } = {}) {
      await page.setViewportSize({ width: W, height: H });
      // הממשק נכנס באנימציה בזמן אמת (טלפון, הכרזה, דיבורית: 180–400 מ"ש) — מחכים שתיגמר
      await page.waitForTimeout(test ? 550 : 300);
      if (test) await page.evaluate(() => { window.__TC3D.render(); window.__TC3D.render(); });
      const file = path.join(OUT, name + '.png');
      await page.screenshot({ path: file });
      taken.push(name);
      if (W !== w || H !== h) await page.setViewportSize({ width: w, height: h });
      return file;
    },
  };
}

// ---------- מה כתוב על המסך ----------
// window.__ui.read() — הטקסטים הגלויים עכשיו. window.__ui.log — כל שינוי (דגימה כל 40 מ"ש; זמן אמת + W.tick שהתסריט מעדכן)
export const UI_WATCH = () => {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const q = (s) => document.querySelector(s);
  const on = (el) => !!el && el.classList.contains('on');
  const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); return +cs.opacity > 0.05 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
  function read() {
    const o = {};
    const ob = q('.tcui .objective'); o.obj = on(ob) ? norm(ob.innerText) : '';
    const bn = q('.tcui .banner'); o.banner = bn && on(bn) && vis(bn) ? norm(bn.innerText) : '';
    o.toast = [...document.querySelectorAll('.tcui .toasts .toast')].filter(vis).map((e) => norm(e.innerText)).join(' | ');
    const sb = q('.tcui .sub'); o.sub = on(sb) ? norm([...sb.children].filter((c) => c.style.display !== 'none').map((c) => c.textContent).join(' ¦ ')) : '';
    const nf = q('.tcui .notif'); o.notif = on(nf) ? norm(nf.innerText) : '';
    const hf = q('.tcui .handsfree'); o.hands = on(hf) ? norm(hf.innerText) : '';
    const pw = q('.phone-wrap'); const call = pw && on(pw) ? pw.querySelector('.call') : null; o.call = call ? norm(call.innerText) : '';
    o.phone = pw && on(pw) && !call ? norm((pw.querySelector('.phone') || pw).innerText).slice(0, 200) : '';
    const ch = q('.tcui .choice'); o.choice = on(ch) ? norm(ch.innerText) : '';
    return o;
  }
  const W = { log: [], last: {}, tick: 0, read };
  window.__ui = W;
  const sample = () => {
    try {
      if (!document.querySelector('.tcui')) return;
      const o = read();
      for (const k of Object.keys(o)) {
        if (o[k] !== (W.last[k] || '')) { W.log.push({ t: Math.round(performance.now()), tick: W.tick, k, v: o[k] }); W.last[k] = o[k]; }
      }
    } catch { /* */ }
  };
  setInterval(sample, 40);
};

// ---------- הנהג (בתוך הדף) — מ-tests/qa/r5/chapters.mjs ----------
export const BOT = `
window.__bot = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), U = T.api('ui');
  const I = T.input;
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false };
  const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
  const set = async (k, v) => { if (keys[k] !== v) { keys[k] = v; await window.kbd(CODE[k], v); } };
  const off = async () => { for (const k in keys) await set(k, false); };
  const key = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  // נהיגה לאורך path עד שהמצב של המשימה משתנה / הגעה / תקיעה
  async function drive(pts, o) {
    o = o || {};
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const k0 = key(M.active());
    const tg0 = (M.active() || {}).target;
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    let s = 0, i = 1, ticks = 0, stuck = 0, rev = 0, hits = 0, maxK = 0, unstuck = 0, revs = 0;
    const trail = [];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const N = 5;
    const rt0 = performance.now();
    while (ticks < (o.max || 60 * 150)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) break;
      // התקדמות על הקו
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
      // מהירות רצויה: לפי העיקול קדימה ולפי המרחק לסוף
      let curv = 0;
      const a1 = at(s + look), a2 = at(s + look + 25);
      const h1 = Math.atan2(a1[0] - v.x, -(a1[1] - v.z)), h2 = Math.atan2(a2[0] - a1[0], -(a2[1] - a1[1]));
      curv = Math.abs(wrap(h2 - h1));
      let vmax = (o.speed || 20) * (curv > 1.2 ? 0.35 : curv > 0.7 ? 0.5 : curv > 0.35 ? 0.75 : 1);
      vmax = Math.min(vmax, 3 + Math.sqrt(Math.max(0, left - (o.stopShort || 4))) * 2.2);
      if (o.slowEnd && left < 30) vmax = Math.min(vmax, 2.5);
      const endD = Math.hypot(pts[pts.length - 1][0] - v.x, pts[pts.length - 1][1] - v.z);
      if (!o.race && (left < (o.stopShort || 4) + 1 || endD < (o.stopShort || 4) + 1)) vmax = 0;
      if (o.race) vmax = Math.max(vmax, 12);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      // תקיעה: נוסעים אחורה קצת
      if (spd < 0.8 && ticks > 60) stuck += N; else stuck = Math.max(0, stuck - N);
      if (ticks % 600 < N) trail.push([Math.round(v.x), Math.round(v.z), Math.round(spd * 3.6), Math.round(s), Math.round((v.damage || 0) * 100)]);
      if (stuck > 150 && !rev) { rev = 70; stuck = 0; revs++; }
      // אחרי 3 ניסיונות אחורה — כמו שחקן שמחלץ את עצמו: מקפיצים 12 מ' קדימה על המסלול
      // הרכב לא זז גם אחרי חילוץ (הרוס / חסום): כמו שחקן — יוצאים ולוקחים רכב אחר שעומד קרוב
      if (unstuck >= 3 && revs >= 3) {
        const other = V.nearest(v.x, v.z, 40, (o) => o.id !== vid && o.kind !== 'boat');
        if (other) { await off(); await window.kbd('KeyF', true); await window.kbd('KeyF', false); T.step(60); const o = V.get(other); if (o) { P.teleport(o.x + 2.5, o.z, 0); T.step(3); P.enter(other); T.step(60); } return { why: 'swap', ticks, s, total, maxK, unstuck, trail, swapped: other, dmg: Math.round((v.damage || 0) * 100) }; }
      }
      if (revs >= 3) { const q = at(s + 12), q2 = at(s + 16); V.teleport(vid, { x: q[0], z: q[1], heading: Math.atan2(q2[0] - q[0], -(q2[1] - q[1])) }); revs = 0; unstuck++; T.step(2); }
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
      if (key(a) !== k0 || (o.race && !o.chase && tkey(a && a.target) !== tkey(tg0))) { await off(); return { why: 'step', ticks, s, total, maxK, unstuck, trail, ms: Math.round(performance.now() - rt0) }; }
      if (o.until && o.until()) { await off(); return { why: 'until', ticks, s, total, maxK, unstuck, trail }; }
      if (vmax === 0 && spd < 1.5) { await off(); return { why: 'end', ticks, s, total, maxK, unstuck, trail }; }
    }
    await off();
    return { why: ticks >= (o.max || 60 * 150) ? 'timeout' : 'novehicle', ticks, s, total, maxK, unstuck, trail };
  }
  return { drive, off, key };
})();
`;

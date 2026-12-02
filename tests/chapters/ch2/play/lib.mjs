// [סבב 7, סוכן A — פרק 2] עזרים לתסריטי החקירה ול-tests/chapters/ch2.mjs: דפדפן SwiftShader, בנייה, שרת,
// מצב "בוט במקלדת אמיתית" (?test&rstill&keys — כל המקשים ב-page.keyboard, הזמן מתקדם רק ב-__TC3D.step),
// רשם אירועים בתוך הדף (כל אירוע עם מספר הצעד), ונהג "שחקן סביר" בתוך הדף עם סגנונות נהיגה.
// הנהג: מסלול על הכבישים (כמו ה-GPS), מהירות לפי העיקול קדימה (תאוצה צידית ובלימה של אדם, לא של מכונה),
// הגה במקשים עם "שטח מת" וזמן תגובה של ~0.13 שנ' (8 צעדים), עוקף/בולם מאחורי רכבים בתנועה, ונסיגה כשנתקעים.
// קיצורי __TC3D משמשים רק כדי להגיע למקום (התחלת פרק 2, טלפורט לפני הקטע הנבדק) — לא כדי לעקוף את מה שבודקים.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve } from '../../../../tools/serve.mjs';
import { ROOT, loadWorld, readJson } from '../../../missions/world_node.mjs';
import { createRoadNet } from '../../../../src/systems/missions/roadnet.js';

export { ROOT, readJson };
export const OUT = process.env.CH2_OUT || '/tmp/ch2/A';

export function build() {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  return b.status === 0;
}

let _net = null;
export function roadNet() {
  if (!_net) _net = createRoadNet(loadWorld().roads);
  return _net;
}
// מסלול על הכבישים (כמו ה-GPS של המשחק, בקירוב) — [[x,z], …]
export function roadPath(a, b) {
  const r = roadNet().route(a, b);
  const pts = r && r.length ? r.map((p) => (Array.isArray(p) ? p : [p.x, p.z])) : [[a.x, a.z]];
  pts.push([b.x, b.z]);
  return pts;
}

// ---------- הקוד שבתוך הדף ----------
const PAGE = `
window.__rec = (() => {
  const T = window.__TC3D;
  let seq = (T.events(1)[0] || { seq: 0 }).seq;
  const log = [];
  const KEEP = /^(mission:|race:|audio:voice-start|audio:voice-end|ui:|story:|economy:|vehicle:destroyed|vehicle:respawned|police:|garage:)/;
  let lastSub = '', lastCall = '';
  function pull(tk) {
    const tick = tk ?? T.state().tick;
    const evs = T.events(300);
    if (evs.length && evs[0].seq > seq + 1) log.push({ tick, type: '__lost', p: { from: seq, to: evs[0].seq } });
    let gpsSeen = false;
    for (const e of evs) {
      if (e.seq <= seq) continue;
      seq = e.seq;
      if (e.type === 'ui:gps') gpsSeen = true;
      if (e.type === 'vehicle:collision') {
        const pv = T.api('player').vehicle();
        if (e.payload && (e.payload.vid === pv || (window.__rec.watch && window.__rec.watch.includes(e.payload.vid)))) log.push({ tick, type: e.type, p: { vid: e.payload.vid, other: e.payload.other, otherVid: e.payload.otherVid, impulse: Math.round((e.payload.impulse || 0) * 10) / 10, kmh: e.payload.kmh } });
        continue;
      }
      if (KEEP.test(e.type)) log.push({ tick, type: e.type, p: e.payload });
    }
    // מסלול ה-GPS שחושב עכשיו: אורך מול קו ישר מהשחקן
    if (gpsSeen) {
      const g = T.state().ui.gps, p = T.api('player').position();
      log.push({ tick, type: '__gps', p: g ? { x: g.x, z: g.z, len: g.len, onRoads: g.onRoads, straight: Math.round(Math.hypot(g.x - p.x, g.z - p.z)), px: Math.round(p.x), pz: Math.round(p.z) } : null });
    }
    // הכתובית והשיחה כפי שהן על המסך
    const se = document.querySelector('.sub.on .txt');
    const sub = se ? se.textContent : '';
    if (sub !== lastSub) { lastSub = sub; if (sub) log.push({ tick, type: '__sub', p: { text: sub } }); }
    const ce = document.querySelector('.call-layer .call .nm') || document.querySelector('.handsfree.on .nm');
    const call = ce ? ce.textContent : '';
    if (call !== lastCall) { lastCall = call; log.push({ tick, type: '__call', p: { name: call } }); }
    const be = document.querySelector('.banner.on');
    const ban = be ? be.innerText.replace(/\\s+/g, ' ').trim() : '';
    if (ban !== lastBan) { lastBan = ban; if (ban) log.push({ tick, type: '__banner', p: { text: ban } }); }
    const ne = document.querySelector('.notif.on');
    const nt = ne ? ne.innerText.replace(/\\s+/g, ' ').trim() : '';
    if (nt !== lastNotif) { lastNotif = nt; if (nt) log.push({ tick, type: '__notif', p: { text: nt } }); }
    for (const el of document.querySelectorAll('.toasts .toast')) {
      const tx = el.innerText.replace(/\\s+/g, ' ').trim();
      if (tx && !seenToast.has(el)) { seenToast.add(el); log.push({ tick, type: '__toast', p: { text: tx } }); }
    }
  }
  let lastBan = '', lastNotif = '', lastObj = '';
  function pullObj(tick) {
    const a = T.api('missions').active();
    const o = a ? a.objective : '';
    if (o !== lastObj) { lastObj = o; log.push({ tick, type: '__obj', p: { text: o, step: a ? a.stepId : null } }); }
  }
  const seenToast = new WeakSet();
  // רכבים במעקב (היריב במירוץ): [צעד, vid, x, z, מהירות, נזק] אחרי כל קבוצת צעדים
  const trk = [];
  let tickNow = T.state().tick;
  function track(tick) {
    if (!window.__rec.watch.length) return;
    const V = T.api('vehicles');
    const Cy = T.api('city'), W = T.api('world');
    for (const id of window.__rec.watch) { const v = V.get(id); if (v) trk.push([tick, id, Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10, Math.round(v.speed * 10) / 10, Math.round((v.damage || 0) * 100), Cy && Cy.onRoad ? (Cy.onRoad(v.x, v.z) ? 1 : 0) : -1, W.surfaceAt ? W.surfaceAt(v.x, v.z) : '']); }
  }
  return {
    log, watch: [], trk,
    // render=false — צעדים בלי ציור (T.input.tap של פעולה שלא קיימת = צעד אחד בלי פריים): הסימולציה זהה, רק מהיר יותר
    step(n, render = true) {
      if (render) { const S = T.step(n); tickNow = S.tick; } else { for (let i = 0; i < n; i++) T.input.tap('__ch2'); tickNow += n; }
      pull(tickNow); pullObj(tickNow); track(tickNow);
    },
    tick: () => tickNow,
    // זמן אמת (?test&run): הלולאה רצה לבד — מחכים ms ואוספים את מה שקרה
    async wait(ms) { await new Promise((r) => setTimeout(r, ms)); tickNow = T.state().tick; pull(tickNow); pullObj(tickNow); track(tickNow); },
    pull,
    take() { return log.splice(0); },
    takeTrk() { return trk.splice(0); },
  };
})();

window.__drv = (() => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
  const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
  const CODE = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', boost: 'ShiftLeft' };
  const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
  const set = async (k, v) => { if (keys[k] !== v) { keys[k] = v; await window.kbd(CODE[k], v); } };
  const off = async () => { for (const k in keys) await set(k, false); };
  const mkey = (a) => a ? [a.id, a.stepId, a.phase || '', a.need || '', a.intro ? 'i' : ''].join('|') : 'none';
  // פרופיל מהירות לאורך הקו: כל 5 מ' — מהירות בפנייה לפי העיקול (±10 מ'), ואז מעבר אחורה לפי הבלימה
  function profile(pts, st) {
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1];
    const at = (d) => { d = Math.max(0, Math.min(total, d)); let j = 1; while (j < pts.length - 1 && lens[j] < d) j++; const t = (d - lens[j - 1]) / Math.max(1e-6, lens[j] - lens[j - 1]); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]; };
    const n = Math.max(2, Math.ceil(total / 5) + 1);
    const S = [], H = [];
    for (let i = 0; i < n; i++) { const d = Math.min(total, i * 5); S.push(at(d)); }
    for (let i = 0; i < n; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)]; H.push(Math.atan2(b[0] - a[0], -(b[1] - a[1]))); }
    const vt = [];
    for (let i = 0; i < n; i++) {
      const a = H[Math.max(0, i - 2)], b = H[Math.min(n - 1, i + 2)];
      const span = (Math.min(n - 1, i + 2) - Math.max(0, i - 2)) * 5 || 5;
      const k = Math.abs(wrap(b - a)) / span;
      vt.push(Math.min(st.vmax, Math.sqrt(st.alat / Math.max(k, 1e-4))));
    }
    for (let i = n - 2; i >= 0; i--) vt[i] = Math.min(vt[i], Math.sqrt(vt[i + 1] * vt[i + 1] + 2 * st.abrake * 5));
    return { lens, total, at, vt };
  }
  // רכב לפני: [מרחק, מהירות לאורך הכיוון שלנו, צד פנוי]
  function obstacle(v, vid, spd) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = Math.cos(v.heading), rz = Math.sin(v.heading);
    const reach = 8 + spd * 1.6;
    let best = null;
    for (const o of V.list()) {
      if (o.id === vid || o.kind === 'boat') continue;
      const dx = o.x - v.x, dz = o.z - v.z;
      if (Math.abs(dx) > reach + 5 || Math.abs(dz) > reach + 5) continue;
      const a = dx * fx + dz * fz, l = dx * rx + dz * rz;
      if (a < 2 || a > reach || Math.abs(l) > 2.6) continue;
      const ov = (o.speed || 0) * (Math.sin(o.heading) * fx - Math.cos(o.heading) * fz);
      if (!best || a < best.a) best = { a, l, ov, id: o.id };
    }
    return best;
  }
  // נהיגה לאורך pts. st: {vmax, alat, abrake, N, dead, nitro, avoid}. o: {race, stopShort, until, max, keyStop, tkeyStop}
  async function drive(pts, st, o) {
    o = o || {};
    st = Object.assign({ vmax: 22, alat: 5, abrake: 5, N: 8, dead: 0.05, nitro: false, avoid: true, R: 3 }, st || {});
    let it = 0, realN = 0, realIt = 0;
    const pr = profile(pts, st);
    const { lens, total, at, vt } = pr;
    const k0 = mkey(M.active());
    const tg0 = (M.active() || {}).target;
    const tkey = (t) => t ? Math.round(t.x) + ',' + Math.round(t.z) : '';
    // ההתחלה: הנקודה הקרובה על הקו (עד 150 מ' מההתחלה של הקו, או מ-o.fromS) — כך אפשר לנהוג בקטעים
    let s = 0, i = 1;
    { const v0 = V.get(P.vehicle()) || P.position(); let bd = 1e18; for (let j = 1; j < pts.length; j++) { if (lens[j - 1] > (o.fromS ?? 0) + 150 && j > 2) break; const ax = pts[j - 1][0], az = pts[j - 1][1], dx = pts[j][0] - ax, dz = pts[j][1] - az, L2 = dx * dx + dz * dz || 1; let t = ((v0.x - ax) * dx + (v0.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t)); const d = (v0.x - ax - dx * t) ** 2 + (v0.z - az - dz * t) ** 2; if (d < bd && lens[j - 1] >= (o.fromS ?? 0) - 50) { bd = d; s = lens[j - 1] + Math.sqrt(L2) * t; i = j; } } }
    let ticks = 0, stuck = 0, rev = 0, revs = 0, pulse = 0, maxK = 0, nit = 0, brakes = 0, follow = 0, offT = 0, side = 0;
    const trail = [];
    const N = st.N;
    while (ticks < (o.max || 60 * 240)) {
      const vid = P.vehicle();
      const v = vid && V.get(vid);
      if (!v) { await off(); return { why: 'novehicle', ticks, s, total, maxK, trail }; }
      let best = 1e18, bs = s;
      for (let j = Math.max(1, i - 2); j < Math.min(pts.length, i + 20); j++) {
        const ax = pts[j - 1][0], az = pts[j - 1][1], bx = pts[j][0], bz = pts[j][1];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        let t = ((v.x - ax) * dx + (v.z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
        const d = (v.x - ax - dx * t) ** 2 + (v.z - az - dz * t) ** 2;
        if (d < best) { best = d; bs = lens[j - 1] + Math.sqrt(L2) * t; i = j; }
      }
      s = Math.max(s, Math.min(bs, s + 60));
      const spd = Math.abs(v.speed || 0);
      const left = total - s;
      // מהירות רצויה מהפרופיל (+ מבט קדימה של חצי שנייה)
      const idx = Math.min(vt.length - 1, Math.round((s + spd * 0.5) / 5));
      let want = vt[Math.max(0, idx)];
      if (!o.race) want = Math.min(want, Math.sqrt(2 * st.abrake * Math.max(0, left - (o.stopShort || 4))) + 0.5);
      // תנועה: בולמים מאחורי רכב איטי, ואם הוא עומד/איטי — עוקפים (נקודת המבט זזה הצידה)
      let lat = 0;
      if (st.avoid) {
        const ob = obstacle(v, vid, spd);
        if (ob) {
          const gap = ob.a - 7;
          const safe = Math.max(0, ob.ov) + Math.max(0, gap) * 0.6;
          if (ob.ov < spd - 2 && ob.a < 30) { follow += N; if (follow > 60 || ob.ov < 4) { side = side || (ob.l > 0 ? -1 : 1); offT = 90; } }
          if (offT <= 0) want = Math.min(want, safe);
        } else follow = Math.max(0, follow - N);
        if (offT > 0) { offT -= N; lat = side * 3.4; } else side = 0;
      }
      const look = 5 + spd * 0.45;
      const tp = at(s + look);
      let tx = tp[0], tz = tp[1];
      if (lat) { const t2 = at(s + look + 2); const hh = Math.atan2(t2[0] - tp[0], -(t2[1] - tp[1])); tx += Math.cos(hh) * lat; tz += Math.sin(hh) * lat; }
      const err = wrap(Math.atan2(tx - v.x, -(tz - v.z)) - v.heading);
      maxK = Math.max(maxK, Math.round(spd * 3.6));
      if (spd < 0.8 && ticks > 90 && rev <= 0) stuck += N; else stuck = Math.max(0, stuck - N);
      if (stuck > 100 && rev <= 0) { rev = 70; stuck = 0; revs++; }
      if (ticks % 30 < N) trail.push([Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10, Math.round(spd * 3.6), Math.round(s), Math.round((v.damage || 0) * 100), window.__rec.tick()]);
      if (revs >= 4) { await off(); return { why: 'stuck', ticks, s, total, maxK, trail, revs }; }
      if (rev > 0) {
        rev -= N;
        await set('up', false); await set('boost', false); await set('down', true);
        await set(err > 0 ? 'left' : 'right', true); await set(err > 0 ? 'right' : 'left', false);
      } else {
        const stop = !o.race && left < (o.stopShort || 4) + 1;
        if (stop) want = 0;
        const brake = stop ? spd > 0.3 : spd > want + 1.5;
        if (brake && !keys.down) brakes++;
        await set('down', brake);
        await set('up', !brake && spd < want - 0.3);
        // הגה: מעל השטח המת — לחיצה; טעות קטנה — לחיצות קצרות לסירוגין (כמו אדם עם מקלדת)
        pulse++;
        const a = Math.abs(err);
        const on = a > 0.14 || (a > st.dead && pulse % 2 === 0);
        await set('left', on && err < 0); await set('right', on && err > 0);
        // ניטרו: רק בקטע ישר ארוך, כשהמהירות רחוקה מהיעד (לא כל הזמן)
        let boost = false;
        if (st.nitro && !stop && spd > 12 && want > spd + 8 && vt[Math.min(vt.length - 1, idx + 16)] >= st.vmax * 0.9 && a < 0.08) boost = true;
        if (boost) nit += N;
        await set('boost', boost);
        await set('handbrake', false);
      }
      if (o.realtime) { const tk = window.__rec.tick(); await window.__rec.wait(o.realtime); const dn = window.__rec.tick() - tk; ticks += dn; realN += dn; realIt++; }
      else { window.__rec.step(N, (++it % st.R) === 0); ticks += N; }
      const ma = M.active();
      if (o.keyStop !== false && mkey(ma) !== k0) { await off(); return { why: 'step', ticks, s, total, maxK, trail, brakes, nit }; }
      if (o.tkeyStop && tkey(ma && ma.target) !== tkey(tg0)) { await off(); return { why: 'target', ticks, s, total, maxK, trail, brakes, nit }; }
      if (o.until && window[o.until] && window[o.until]()) { await off(); return { why: 'until', ticks, s, total, maxK, trail, brakes, nit }; }
      if (!o.race && left < (o.stopShort || 4) + 1 && spd < 1) { await off(); return { why: 'end', ticks, s, total, maxK, trail, brakes, nit }; }
      if (o.race && left < 2) { await off(); return { why: 'end', ticks, s, total, maxK, trail, brakes, nit }; }
    }
    await off();
    return { why: 'timeout', ticks, s, total, maxK, trail };
  }
  return { drive, off, mkey, profile };
})();
`;

// סגנונות נהיגה. vmax מ'/ש', alat תאוצה צידית בפנייה (מ'/ש²), abrake בלימה מתוכננת (מ'/ש²)
export const STYLES = {
  careful: { vmax: 14, alat: 2.6, abrake: 2.5, N: 8, dead: 0.05, nitro: false },
  reasonable: { vmax: 22, alat: 4.5, abrake: 4.5, N: 8, dead: 0.05, nitro: false },
  brisk: { vmax: 30, alat: 6, abrake: 6, N: 8, dead: 0.05, nitro: false },
  fast: { vmax: 45, alat: 7.5, abrake: 8, N: 8, dead: 0.045, nitro: true },
};

export async function launch(o = {}) {
  const dist = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
  const server = await serve(dist, 0);
  const browser = await chromium.launch({ headless: !o.headed, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const vw = o.w || 192, vh = o.h || 108;
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (o.init) await page.addInitScript(o.init.fn, o.init.arg);
  // במצב בדיקה האחסון בזיכרון (Map) — לוכדים את השמירה האחרונה כדי לקרוא אותה (שדרוגי הרכב, שמירה למשחק הרגיל)
  await page.addInitScript(() => { const set = Map.prototype.set; Map.prototype.set = function (k, v) { if (typeof k === 'string' && k.startsWith('save.') && typeof v === 'string') window.__lastSave = { k, v }; return set.call(this, k, v); }; });
  const q = o.q || '?test&rstill&keys&nosave';
  const t0 = Date.now();
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 300000 });
  const loadS = (Date.now() - t0) / 1000;
  const test = q.includes('test');
  if (test) {
    await page.exposeFunction('kbd', (code, down) => (down ? page.keyboard.down(code) : page.keyboard.up(code)));
    await page.addScriptTag({ content: PAGE });
  }
  const ev = (fn, a) => page.evaluate(fn, a);
  const G = {
    page, browser, server, errors, ev, loadS, vw, vh,
    step: (n) => ev((n) => window.__rec.step(n), n),
    // מקש אחד (לחיצה ושחרור) — ואז צעד אחד כדי שהמשחק יראה אותו
    async tap(code, n = 2) { await page.keyboard.down(code); await G.step(1); await page.keyboard.up(code); if (n > 1) await G.step(n - 1); },
    st: () => ev(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles');
      const p = P.position(), vid = P.vehicle(), v = vid ? V.get(vid) : null, s = T.state();
      return { tick: s.tick, tod: s.tod, day: s.day, a: M.active(), avail: M.available(), p: { x: p.x, z: p.z, h: p.heading }, vid, vtype: v ? v.type : null, dmg: v ? v.damage : 0, spd: v ? v.speed : 0, money: T.api('economy').money(), retry: s.missions.retry, done: s.missions.done, chapter: s.missions.chapter, ui: s.ui, marks3d: s.missions.markers, comms: s.missions.comms };
    }),
    events: () => ev(() => window.__rec.take()),
    trk: () => ev(() => window.__rec.takeTrk()),
    watch: (ids) => ev((ids) => { window.__rec.watch = ids; }, ids),
    async shot(name, { w = 960, h = 540 } = {}) {
      fs.mkdirSync(OUT, { recursive: true });
      await page.setViewportSize({ width: w, height: h });
      const f = path.join(OUT, name + '.png');
      // ב-SwiftShader תחת עומס הקנבס נלכד לפעמים ריק (שחור) — מציירים שוב ומנסים עד 4 פעמים
      for (let k = 0; k < 4; k++) {
        await ev(() => new Promise((r) => { window.__TC3D.render(); requestAnimationFrame(() => { window.__TC3D.render(); requestAnimationFrame(() => r()); }); }));
        const buf = await page.screenshot({ path: f });
        if (buf.length > 160000) break;
      }
      await page.setViewportSize({ width: vw, height: vh });
      return f;
    },
    // השמירה של המשחק עכשיו (כמו "שמור" — core.save), כ-JSON
    saveData: (slot = 'probe') => ev((slot) => { window.__TC3D.save(slot); return window.__lastSave ? JSON.parse(window.__lastSave.v) : null; }, slot),
    drive: (pts, style, o) => ev(([pts, st, o]) => window.__drv.drive(pts, st, o), [pts, style, o || {}]),
    off: () => ev(() => window.__drv.off()),
    async close() { await browser.close(); await server.close?.(); },
  };
  return G;
}

// פרק 1 "שוחק" (start+complete בכוח — רק כדי להגיע לפרק 2), השחקן ליד המוסך בטנדר הישן של זאב, ממתינים עד ש-m06 זמינה
export async function toChapter2(G, { car = 'oldpickup', at = null } = {}) {
  await G.ev(() => { const M = window.__TC3D.api('missions'); for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) { M.start(id, { force: true }); window.__TC3D.step(5); M.complete(); window.__TC3D.step(5); } });
  const pos = at || (await G.ev(() => { const g = window.__TC3D.api('world').poi('garage_turbo'); return g ? { x: g.x, z: g.z } : null; }));
  const q = roadNet().nearest(pos.x, pos.z, { maxDist: 300 });
  const pose = q ? { x: q.x + Math.cos(q.heading) * 2.5, z: q.z + Math.sin(q.heading) * 2.5, heading: q.heading } : { ...pos, heading: 0 };
  const vid = await G.ev(([car, pose]) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles');
    if (P.vehicle()) { P.exit && P.exit(); T.step(30); }
    const vid = V.spawn(car, pose, { driver: 'none' });
    T.step(2);
    P.teleport(pose.x + Math.cos(pose.heading) * 3, pose.z + Math.sin(pose.heading) * 3, pose.heading);
    T.step(5);
    P.enter(vid);
    T.step(60);
    V.repair && V.repair(vid);
    return vid;
  }, [car, pose]);
  // השורות של פרק 1 שהושלם בכוח עדיין בתור — מחכים שייגמרו (במשחק אמיתי הן נשמעו בזמנן)
  await waitFor(G, `() => window.__TC3D.state().missions.comms === 0`, 60 * 150, 60);
  // אפליקציית המוסך נפתחת לבד כשעומדים במוסך — שחקן סוגר אותה (P) לפני שנוסע
  if (await G.ev(() => window.__TC3D.state().ui.phoneApp)) await G.tap('KeyP', 10);
  await G.events();
  return vid;
}

// מחכים (בצעדים) עד שהתנאי בדף מתקיים, לכל היותר max צעדים
export async function waitFor(G, fnSrc, max = 60 * 120, chunk = 30) {
  let n = 0;
  while (n < max) {
    const ok = await G.ev((src) => (0, eval)(src)(), fnSrc);
    if (ok) return n;
    await G.step(chunk);
    n += chunk;
  }
  return -1;
}
export const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function writeJson(name, obj) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), JSON.stringify(obj, null, 1)); }

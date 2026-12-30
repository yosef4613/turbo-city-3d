// "לשבור את הסיפור" (מכונה 134) — כלי משותף: דפדפן עם מנעול (עד TC3D_SLOTS, ברירת מחדל 3), הפותר (solver.js), ועזרים בתוך הדף (window.B).
//   import { openB } from '../../tests/missions/breaker/lib.mjs';  const h = await openB({ dist, params: '&flow' });
//   await h.ev(async () => { await B.begin('m05', 5); … });  await h.shot('m05_s6');  await h.close();
// B.begin(id, from) — מתחילים משימה בשלב · B.world() — צילום העולם · B.reload() — שמירה וטעינה באותו דף, לפני/אחרי · B.diff(a, b)
// B.until({step, phase}) — הפותר עד שלב פנימי · B.finish() — הפותר עד סוף המשימה · B.stepOn() — עד סוף השלב · B.log() — אירועים מאז הפעם הקודמת
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { ROOT, readJson } from '../world_node.mjs';
process.env.TC3D_SLOTS = process.env.TC3D_SLOTS || '3';
const { slot } = await import('../human/human.mjs');

export const STEPS = {}; // משימה → [{id, type}]
for (const c of readJson('data/story/chapters.json').chapters) for (const m of readJson(c.file).missions) STEPS[m.id] = m.steps.map((s) => ({ id: s.id, type: s.type }));
export const STORY = Object.keys(STEPS).filter((k) => /^m\d\d$/.test(k));
export { ROOT };

const INPAGE = `
window.B = (() => {
  const T = window.__TC3D, A = (k) => T.api(k), M = A('missions'), P = A('player'), V = A('vehicles');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const safe = (fn, d = null) => { try { const r = fn(); return r === undefined ? d : r; } catch { return d; } };
  let seq = (T.events(1)[0] || { seq: 0 }).seq;
  const B = {
    T, M, P, V, wait,
    // n צעדים, עם נשימה של זמן אמת (טעינות אסינכרוניות)
    async run(sec, real = 0) { for (let i = 0; i < sec * 6; i++) { T.step(10); if (real) await wait(real); } },
    async waitFor(fn, sec = 20, real = 15) { for (let i = 0; i < sec * 6; i++) { if (safe(fn)) return true; T.step(10); await wait(real); } return !!safe(fn); },
    a: () => M.active(),
    inside() {
      const C = A('city'), out = [];
      for (const k of ['rooms', 'mall', 'terminal', 'skytower', 'inside']) safe(() => { const I = C[k](); if (I && I.inside && I.inside()) out.push(k + (I.where ? ':' + JSON.stringify(I.where()) : '')); });
      safe(() => { if (A('growth').interior().inside()) out.push('garage'); }); safe(() => { if (A('home').inside()) out.push('home'); }); safe(() => { if (C.cablecar().riding()) out.push('cablecar'); });
      return out.join(',') || null;
    },
    leave() { const C = A('city'); for (const k of ['rooms', 'mall', 'terminal', 'skytower', 'inside']) safe(() => { const I = C[k](); if (I && I.inside && I.inside()) I.exit(); }); safe(() => { if (A('growth').interior().inside()) A('growth').interior().exit(); }); safe(() => { if (A('home').inside()) A('home').exit(); }); },
    // מה שהשחקן רואה עכשיו: משימה, יוסף, רכב, מבנה, משטרה, שעה, מזג אוויר, מסך, שליטה, רכבים חונים לידו, דמויות, חפצי המשימה, קבוצות בסצנה
    world() {
      const p = P.position(), a = M.active(), st = T.state(), U = A('ui'), rs = safe(() => M.realState(), {}) || {}, groups = {};
      for (const c of A('render').scene().children) { const k = (c.name || c.type) + (c.visible ? '' : '(hidden)'); groups[k] = (groups[k] || 0) + 1; }
      const vid = P.vehicle(), v = vid && V.get(vid);
      return {
        mission: a && { id: a.id, step: a.stepId, phase: a.phase || null, type: a.type, obj: a.objective, need: a.need || null, target: a.target && { x: a.target.x, z: a.target.z, label: a.target.label || null }, left: a.timeLeft ?? null, scene: !!a.scene, intro: !!a.intro, locked: a.locked || 0 },
        retry: st.missions.retry, next: safe(() => M.storyNext()),
        pos: { x: +p.x.toFixed(1), y: +(p.y || 0).toFixed(1), z: +p.z.toFixed(1), mode: P.mode() }, car: v && { id: vid, type: v.type, dmg: +(v.damage || 0).toFixed(2), color: v.color, kmh: Math.round(p.kmh || 0) },
        water: !!safe(() => A('world').isWater(p.x, p.z)), inside: B.inside(), wanted: A('police').wanted() || 0, police: safe(() => A('police').enabled(), null), money: A('economy').money(),
        tod: st.tod, day: st.day, weather: safe(() => st.render.weather.kind || st.render.weather), faded: !!safe(() => U.faded()), open: safe(() => U.isOpen()), cine: !!safe(() => U.cinematic()), ctl: P.controlEnabled(), cam: safe(() => P.cameraMode()),
        cars: V.list().filter((q) => q.driver !== 'ai' && Math.hypot(q.x - p.x, q.z - p.z) < 120).map((q) => q.type + '@' + Math.round(q.x) + ',' + Math.round(q.z) + (q.id === vid ? '*' : '')).sort(),
        npcs: safe(() => A('npc').list().map((id) => { const g = A('npc').get(id); return id + '@' + Math.round(g.x) + ',' + Math.round(g.z); }).sort(), []),
        props: (rs.props || []).map((q) => (q.label || q.kind) + ':' + q.where), hand: rs.hand ? (rs.hand.label || rs.hand.kind || true) : null, cargo: (rs.cargo || []).length,
        groups, flags: M.progress().flags, done: M.progress().done.length, errs: Object.entries(T.errors()).filter(([, x]) => x && x.length).map(([k, x]) => k + ': ' + x.map((y) => y.phase + ' ' + y.error).join('; ')),
      };
    },
    // הבדלים שיש להם משמעות לשחקן (לא תנועה, לא כמה מטרים)
    diff(a, b) {
      const d = [], far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
      if (!!a.mission !== !!b.mission) d.push('משימה: ' + JSON.stringify([a.mission, b.mission]));
      if (a.mission && b.mission) { const nn = (q) => (typeof q === 'string' ? q.replace(/[\\d:.,%]+/g, '#') : q); for (const k of ['id', 'step', 'phase', 'obj', 'need', 'scene']) if (nn(a.mission[k]) !== nn(b.mission[k])) d.push(k + ': ' + a.mission[k] + ' → ' + b.mission[k]); if (a.mission.target && !b.mission.target) d.push('המטרה נעלמה'); if (a.mission.target && b.mission.target && far(a.mission.target, b.mission.target) > 25) d.push('המטרה זזה ' + Math.round(far(a.mission.target, b.mission.target)) + " מ'"); }
      if (far(a.pos, b.pos) > 6) d.push('יוסף זז ' + Math.round(far(a.pos, b.pos)) + " מ'"); if (Math.abs(a.pos.y - b.pos.y) > 1.5) d.push('גובה ' + a.pos.y + ' → ' + b.pos.y); if (a.pos.mode !== b.pos.mode) d.push('מצב ' + a.pos.mode + ' → ' + b.pos.mode);
      if ((a.car && a.car.type) !== (b.car && b.car.type)) d.push('רכב ' + (a.car && a.car.type) + ' → ' + (b.car && b.car.type)); else if (a.car && b.car) { if (a.car.color !== b.car.color) d.push('צבע הרכב'); if (Math.abs(a.car.dmg - b.car.dmg) > 0.1) d.push('נזק ' + a.car.dmg + ' → ' + b.car.dmg); }
      for (const k of ['inside', 'wanted', 'money', 'weather', 'faded', 'ctl', 'cine', 'hand', 'cargo', 'done']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) d.push(k + ': ' + JSON.stringify(a[k]) + ' → ' + JSON.stringify(b[k]));
      const h = (b.day - a.day) * 24 + b.tod - a.tod; if (Math.abs(h) > 0.4) d.push('שעה ' + a.tod.toFixed(1) + ' → ' + b.tod.toFixed(1) + ' (יום ' + (b.day - a.day) + ')');
      const set = (n, x, y, key) => { const kx = x.map(key), ky = y.map(key), gone = kx.filter((q) => !ky.includes(q)), add = ky.filter((q) => !kx.includes(q)); if (gone.length) d.push(n + ' נעלמו: ' + gone.join(' ')); if (add.length) d.push(n + ' נוספו: ' + add.join(' ')); };
      set('דמויות', a.npcs, b.npcs, (q) => q.split('@')[0]); set('רכבים', a.cars, b.cars, (q) => q.split('@')[0].replace('*', '')); set('חפצים', a.props, b.props, (q) => q);
      for (const k of new Set([...Object.keys(a.groups), ...Object.keys(b.groups)])) if ((a.groups[k] || 0) !== (b.groups[k] || 0)) d.push('קבוצה ' + k + ' ' + (a.groups[k] || 0) + '→' + (b.groups[k] || 0));
      if (JSON.stringify(a.flags) !== JSON.stringify(b.flags)) d.push('דגלים ' + JSON.stringify(a.flags) + ' → ' + JSON.stringify(b.flags));
      if (b.errs.length > a.errs.length) d.push('שגיאות: ' + b.errs.slice(a.errs.length).join(' | '));
      return d;
    },
    async clean() { M.trigger('abort'); if (M.active()) M.abort(); safe(() => A('ui').closeChoice('missions:retry')); T.input.clear(); B.leave(); P.setControlEnabled(true); { const v = P.vehicle(), o = v && V.get(v), sp = o && V.spec(o.type); if (sp && sp.kind === 'boat') { P.exit(true); V.despawn(v); P.teleport(1420, 2176, 0); T.step(60); } } /* מקרה קודם (m20) נגמר בסירה בים: משם אי אפשר לצאת */ T.step(30); await wait(30); },
    // מתחילים משימה בשלב from (0 — עם הפתיח). כל המשימות שלפניה מסומנות כגמורות
    async begin(id, from = 0) {
      await B.clean();
      const list = M.list().filter((m) => m.kind === 'story' || m.kind === 'growth' || m.kind === 'home').map((m) => m.id), i = list.indexOf(id);
      if (i > 0 && M._doneForTest) M._doneForTest([...list.slice(0, i), ...(/^m/.test(id) ? list.filter((x) => /^[gh]\\d/.test(x)) : [])]); // המוסך והבית באים בין משימות הסיפור — שלא יתחילו באמצע הבדיקה
      const ok = M.start(id, { force: true, from });
      T.step(20); await wait(30); if (ok) await B.waitFor(() => M.active(), 4); return ok; // מעבר עם החשכה (bridge.cut) — המשימה מתחילה אחרי חצי שנייה
    },
    solve: (o) => { const a = M.active(); return a ? window.__solveMission(a.id, { noStart: true, ...(o || {}) }) : Promise.resolve({ ok: false, why: 'אין משימה' }); },
    until: (o) => { const a = M.active(); return B.solve({ onlyStep: o.step || (a && a.stepId), untilStep: o.step || (a && a.stepId), untilPhase: o.phase, guard: o.guard || 400 }); },
    async stepOn() { const a = M.active(); if (!a) return null; return B.solve({ onlyStep: a.stepId }); },
    finish: (o) => B.solve(o),
    // שמירה וטעינה באותו דף: { before, after, diff, restore } — אחרי שהמשימה המשיכה לבד
    async reload(sec = 6, slot = 'brk') {
      const before = B.world(); T.save(slot); T.load(slot);
      const had = !!before.mission; await B.waitFor(() => !had || M.active(), sec); await B.run(0.7, 10);
      const after = B.world(), rs = T.state().missions.guard.restores;
      return { before, after, diff: B.diff(before, after), restore: rs[rs.length - 1] || null };
    },
    log() { const out = []; for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; if (/^(mission|story|job|police:(wanted|busted)|vehicle:destroyed)/.test(e.type)) out.push(e.type + ' ' + JSON.stringify(e.payload).slice(0, 160)); } return out; },
    tap(k, n = 1, gap = 3) { for (let i = 0; i < n; i++) { T.input.tap(k); T.step(gap); } }, // F: 'action' · G: 'mission' · E: 'enter' (src/core/input.js)
    // נכנסים לרכב מסוג type ליד יוסף
    car(type = 'sedan', o = {}) { for (let i = 0; i < 30 && P.vehicle(); i++) { P.exit(o.force); T.step(15); } const p = P.position(), v = V.spawn(type, { x: p.x + 3, z: p.z, heading: p.heading, ...o.at }, { driver: 'none' }); T.step(2); if (v) { const q = V.get(v); P.teleport(q.x + 1.5, q.z, q.heading); P.enter(v); T.step(120); } return P.vehicle(); },
  };
  return B;
})();`;

// o.fast: false — משפטים באורך האמיתי שלהם (לא במצב המהיר של test=missions)
export async function openB(o = {}) {
  // TC3D_PRIO=1 — הבא בתור: מי שבלי קדימות מחכה עד שהוא מקבל דפדפן (אותו מספר דפדפנים בסך הכול)
  const want = '/tmp/tc3d_browser_slots/prio';
  if (process.env.TC3D_PRIO) { fs.mkdirSync(path.dirname(want), { recursive: true }); fs.writeFileSync(want, String(process.pid)); }
  else for (;;) { let pid = 0; try { pid = +fs.readFileSync(want, 'utf8'); process.kill(pid, 0); } catch { break; } await new Promise((r) => setTimeout(r, 1000)); }
  const free = await slot(+process.env.TC3D_SLOTS);
  if (process.env.TC3D_PRIO) { try { if (fs.readFileSync(want, 'utf8') === String(process.pid)) fs.rmSync(want); } catch { /* */ } }
  const server = await serve(path.resolve(o.dist || process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  let page;
  const load = async () => {
    page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
    page.setDefaultTimeout(0);
    await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
    // בלי ציור (פי כמה מהיר במעבד בלי כרטיס מסך): קריאות הציור מדולגות, וכל שאר הקוד רץ כרגיל. shot() מחזיר את הציור לצילום. openB({draw:true}) — תמיד מצייר
    if (!o.draw) await page.addInitScript(() => { window.__nodraw = true; const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer', 'generateMipmap']) { const f = G && G[k]; if (f) G[k] = function (...a) { if (!window.__nodraw) return f.apply(this, a); }; } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 900)); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(server.url + (o.fast === false ? '?test' : '?test=missions') + (o.params ?? '&flow'));
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
    await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
    await page.addScriptTag({ content: INPAGE });
  };
  await load();
  const h = {
    errors, get page() { return page; }, ev: (fn, a) => page.evaluate(fn, a),
    // סוגרים את הדף ופותחים את המשחק מחדש (כמו מחר בבוקר), עם אותה שמירה
    // (במצב בדיקה האחסון בזיכרון בלבד: מעבירים את המחרוזת עצמה מדף לדף)
    async fresh(slotName = 'brk') {
      const raw = await page.evaluate((s) => { const T = window.__TC3D, J = JSON.stringify; let d = null; JSON.stringify = (v, ...a) => { const r = J(v, ...a); if (v && v.systems && v.clock) d = r; return r; }; T.save(s); JSON.stringify = J; return d; }, slotName);
      await page.close(); await load();
      return page.evaluate(([s, raw]) => { const T = window.__TC3D, J = JSON.stringify; T.step(20); JSON.stringify = (v, ...a) => (v && v.systems && v.clock ? raw : J(v, ...a)); T.save(s); JSON.stringify = J; return T.load(s); }, [slotName, raw]);
    },
    async shot(file, w = 960, hh = 540) { await page.setViewportSize({ width: w, height: hh }); await page.evaluate(() => { window.__nodraw = false; window.__TC3D.step(2); window.__TC3D.render(); }); fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); await page.screenshot({ path: file, type: 'jpeg', quality: 70 }); await page.setViewportSize({ width: 192, height: 108 }); if (!o.draw) await page.evaluate(() => { window.__nodraw = true; }); return file; },
    async close() { await browser.close(); await server.close?.(); free(); },
  };
  return h;
}

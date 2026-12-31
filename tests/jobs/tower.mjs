#!/usr/bin/env node
// בדיקת הקריירה "מגדל הפיקוח" (missions/jobs/careers/tower.js + traffic/airport/ops.js atc): שלוש המשמרות עד הסוף עם מטוסי השדה האמיתיים,
// מקשים (חצים + Enter), משמרת גרועה (שלושה "כמעט אירוע" — נכשלת), ביטול באמצע: המצלמה, השליטה, מזג האוויר והשדה חוזרים לעצמם.
// שימוש: node tests/jobs/tower.mjs [--no-build] [--only landing]
import fs from 'node:fs';
import path from 'node:path';
import { openGame, ok, finish, build, ROOT } from './career_helpers.mjs';

const argv = process.argv.slice(2);
build(argv);
const modes = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : ['landing', 'taxi', 'special'];
const G = await openGame('?test&seed=3&tod=10&nomenu');
const { page, errors } = G;
const NAMES = ['tower-gate', 'tower-cab'];
try {
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/jobs/tower_bot.js'), 'utf8') });
  await page.evaluate(() => {
    const T = window.__TC3D; window.__jobs.prepare(); T.api('economy').unlock('jobs:tower'); T.step(300);
    window.__up = (mode) => {
      const M = T.api('missions'), P = T.api('player'), C = window.__career('tower');
      window.__force('tower', mode);
      if (!M.startJob('tower')) return null;
      for (let i = 0; i < 200 && M.active() && M.active().intro; i++) T.step(10);
      if (P.vehicle()) P.exit(true);
      P.teleport(2250, 3392, Math.PI); T.step(30);
      const near = M.active().objective;
      T.input.hold('up'); for (let i = 0; i < 80 && C.debug().phase === 'go'; i++) { P.view && P.view(Math.PI, 0); T.step(6); } T.input.release('up');
      const walked = C.debug().phase === 'work';
      if (!walked) { P.teleport(C.debug().door.x, C.debug().door.z, Math.PI); T.step(4); }
      return { near, walked, cam: P.cameraMode(), ctl: P.controlEnabled() };
    };
    window.__state = () => ({ cam: T.api('player').cameraMode(), ctl: T.api('player').controlEnabled(), wx: T.api('render').weather(), atc: T.api('traffic').transit().atc.on(), left: window.__leftovers(['tower-gate', 'tower-cab'], '.tc-tw') });
  });
  const seen = [];
  for (const mode of modes) {
    const r = await page.evaluate(async (mode) => {
      const T = window.__TC3D, M = T.api('missions'), EC = T.api('economy'), C = window.__career('tower');
      const m0 = EC.money(), wx0 = T.api('render').weather(), out = { mode, wx0, up: window.__up(mode), cmds: [] };
      if (!out.up) return out;
      let min = 1e9, i = 0;
      for (; i < 460 && M.active() && C.debug(); i++) {
        const c = window.__towerBot(C.debug(), 'good'); if (c) out.cmds.push(c);
        T.step(60);
        const P = T.api('traffic').transit().atc.live().filter((q) => !['gone', 'parked', 'docking'].includes(q.phase));
        for (const q of P) if (q.phase === 'taxi_in' || q.phase === 'rollout') (out.types ||= {})[q.type] = 1;
        for (let a = 0; a < P.length; a++) for (let b = 0; b < a; b++) { const d = Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z, (P[a].y - P[b].y) * 4); if (d < min) { min = d; out.who = [i, ...[P[a], P[b]].map((q) => `${q.type} ${q.phase} ${Math.round(q.x)},${Math.round(q.z)}`)].join(' · '); } }
        if (i === 40) { T.render(); out.wxMid = T.api('render').weather(); out.cards = document.querySelectorAll('.tc-tw .c').length; }
        if (i % 12 === 0) await new Promise((q) => setTimeout(q, 0));
      }
      out.sec = i; out.min = Math.round(min);
      if (M.active()) { out.stuck = C.debug().shift.active().map((q) => q.name + ' ' + q.p.phase + ' ' + q.req); M.abort(); }
      T.step(30); T.render();
      out.ev = (T.events(400).filter((e) => e.type === 'tower:done').pop() || {}).payload;
      out.paid = EC.money() - m0; out.after = window.__state();
      return out;
    }, mode);
    console.log('  ' + mode, JSON.stringify(r));
    ok(`${mode}: נכנסים בהליכה, המצלמה במגדל והשליטה נעולה`, r.up && r.up.walked && r.up.cam === 'cut' && !r.up.ctl, JSON.stringify(r.up));
    ok(`${mode}: המשמרת הושלמה בלי אירוע, ושולם`, r.ev && r.ev.near === 0 && r.ev.flights >= 4 && r.paid > 0, r.ev ? `${r.sec} שנ׳ · ${r.ev.good} אישורים · ₪${r.paid}` : JSON.stringify(r.stuck));
    seen.push(...Object.keys(r.types || {}));
    ok(`${mode}: אף מטוס לא התקרב למטוס אחר בתנועה`, r.min > 38, `${r.min} מ׳ — ${r.who}`);
    ok(`${mode}: הכול חזר — מצלמה, שליטה, מזג אוויר, שדה`, r.after && r.after.cam !== 'cut' && r.after.ctl && !r.after.atc && !r.after.left.length && r.after.wx === r.wx0, JSON.stringify(r.after));
    if (mode === 'special') ok('special: ערפל, רכב על המסלול ומטוס בעדיפות', r.wxMid === 'fog' && r.cmds.some((c) => /truck/.test(c)) && r.cmds.some((c) => /around/.test(c)), r.cmds.join(' '));
    await page.evaluate(() => { for (let i = 0; i < 20; i++) window.__TC3D.step(60); });
  }
  if (modes.length > 1) ok('r9-planes: במשמרות נוחתים גם הדגמים החדשים (הענק עם הכנף המתקפלת, צר־הגוף הקטן)', seen.includes('AC-XG-01') && seen.includes('AC-QJ-01'), [...new Set(seen)].join(' '));
  const k = await page.evaluate(async () => {
    const T = window.__TC3D, M = T.api('missions'), C = window.__career('tower'), I = T.input, out = {};
    const tap = (a) => { I.hold(a); T.step(1); I.release(a); T.step(1); };
    window.__up('taxi'); T.step(60);
    const s0 = C.debug().sel; tap('down'); out.moved = C.debug().sel !== s0;
    const it = C.debug().shift.active().find((q) => q.req); C.debug().st.sel = it; const o0 = it.sel; tap('left'); out.opt = it.sel !== o0; out.good0 = C.debug().shift.S.log.length;
    tap('use'); out.sent = C.debug().shift.S.log.length > out.good0;
    M.abort(); T.step(20); T.render(); out.abort = window.__state();
    window.__up('landing');
    for (let i = 0; i < 260 && M.active(); i++) { window.__towerBot(C.debug(), 'bad'); T.step(60); if (i % 15 === 0) await new Promise((q) => setTimeout(q, 0)); }
    out.failed = T.events(400).some((e) => e.type === 'mission:failed' && /tower/.test(e.payload.id)); out.active = !!M.active();
    if (M.active()) M.abort();
    T.step(20); T.render(); out.fail = window.__state();
    return out;
  });
  ok('מקשים: ↓ מחליף טיסה, ← מחליף הוראה, Enter נותן אותה', k.moved && k.opt && k.sent, JSON.stringify(k));
  ok('ביטול באמצע: הכול חוזר', k.abort.cam !== 'cut' && k.abort.ctl && !k.abort.atc && !k.abort.left.length, JSON.stringify(k.abort));
  ok('שלושה "כמעט אירוע" — המשמרת נגמרת, והכול חוזר', k.failed && !k.active && k.fail.ctl && !k.fail.atc && !k.fail.left.length, JSON.stringify(k.fail));
  ok('אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message); }
await G.close();
finish();

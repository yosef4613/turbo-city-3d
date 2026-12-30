#!/usr/bin/env node
// המשאיות של הנמל (r7-port): כל סוג עושה סיבוב שלם — נטען, פורק ביעד אמיתי וחוזר; הנגרר מתקפל נכון ולא קופץ; אף משאית לא תקועה;
// השחקן עולה על ראש תורן: הנגרר והמטען נשארים עליו, הוא נגרר אחריו בפנייה וברוורס, ומי שבחוץ לא עובר דרכו.
// TC3D_DIST=<בנייה> node tests/port/trucks.mjs [--part chain|drive]
import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const part = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : null;
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; }, errs = [];
const s = await serve(process.env.TC3D_DIST || 'dist', 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await br.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(0);
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /נמל:/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await p.goto(s.url + '?test&nosave&quality=low&tod=11'); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 200000 });
if (!part || part === 'chain') {
  const r = await p.evaluate(() => {
    const T = window.__TC3D, P = T.api('traffic').port(), out = { modes: {}, wait: 0, who: '', fold: 0, jump: 0, clip: 0 }; T.api('player').teleport(1262, 2744, 0); T.step(60);
    const last = new Map();
    for (let i = 0; i < 25 * 60 * 2; i++) { // 25 דקות, כל חצי שנייה
      T.simOnly(30);
      for (const t of P.road.trucks) {
        (out.modes[t.cls] = out.modes[t.cls] || new Set()).add(t.mode + (t.mode === 'dest' ? ':' + t.d.D.id : ''));
        if (!t.agent && (t.wt || 0) > out.wait && !t.drop && t.mode !== 'dest' && !(t.leg.kind === 'depot')) { out.wait = t.wt; out.who = t.id + ' ' + t.cls + ' ' + t.mode + ' ' + Math.round(t.s); }
        if (t.rig && t.dm.semi) { const f = Math.abs(Math.atan2(Math.sin(t.rig.th - t.h), Math.cos(t.rig.th - t.h))); out.fold = Math.max(out.fold, f); const q = last.get(t.id); if (q && q.vid === t.vid && q.on && Math.hypot(q.x - t.rig.hx, q.z - t.rig.hz) < 12) out.jump = Math.max(out.jump, Math.abs(Math.atan2(Math.sin(t.rig.th - q.th), Math.cos(t.rig.th - q.th))) - Math.hypot(q.x - t.rig.hx, q.z - t.rig.hz) / 7.6); last.set(t.id, { vid: t.vid, on: t.rig.hx < 1e8, x: t.rig.hx, z: t.rig.hz, th: t.rig.th }); } else last.delete(t.id);
      }
    }
    for (const k in out.modes) out.modes[k] = [...out.modes[k]]; out.trips = P.road.trucks.map((t) => [t.cls, t.trips]); return out;
  });
  for (const [c, dests] of [['semi', 1], ['cont', 2], ['box', 1], ['tank', 1], ['cars', 1]]) ok(r.modes[c] && r.modes[c].filter((m) => /^dest:/.test(m)).length >= dests && ['port', 'go', 'back'].every((m) => r.modes[c].includes(m)), `${c}: סיבוב שלם — ${(r.modes[c] || []).join(' ')}`);
  ok(r.trips.every(([, n]) => n >= 1), 'כל משאית פרקה וחזרה: ' + r.trips.map((q) => q.join(' ')).join(' · '));
  ok(r.wait < 150, `אף אחת לא תקועה (הארוך ביותר ${Math.round(r.wait)} שנ', ${r.who})`);
  ok(r.fold > 0.4 && r.fold < 1.33, `הנגרר מתקפל בפנייה, ולא יותר מדי (${Math.round(r.fold * 57)}°)`);
  ok(r.jump < 0.35, `הנגרר מסתובב רק כפי שהפין התקדם, בלי קפיצות (חריגה מרבית ${Math.round(r.jump * 57)}°)`);
}
if (!part || part === 'drive') {
  const r = await p.evaluate(() => {
    const T = window.__TC3D, V = T.api('vehicles'), P = T.api('traffic').port(), Pl = T.api('player'), out = {}; Pl.teleport(1262, 2744, 0); T.step(40);
    let t = null; for (let i = 0; i < 900 && !t; i++) { T.simOnly(60); t = P.road.trucks.find((q) => q.cls === 'semi' && q.vid && q.cargo && !q.agent && q.mode === 'port' && q.v > 1); }
    if (!t) return { none: true };
    const vid = t.vid, num = t.cargo.boxes[0].num; if (Pl.mode() === 'drive') Pl.exit(true);
    Pl.enter(vid); T.step(20);
    const R = () => P.road.rigs.get(vid); out.driver = V.get(vid).driver; out.cargo = !!(R() && R().cargo && R().cargo.boxes[0].num === num); out.free = t.vid !== vid;
    // מסלול פתוח (שדה התעופה): ישר, פנייה, ורוורס
    Pl.teleport(1700, 3600, Math.PI / 2); T.step(10); const f = () => { const g = V.get(vid), r = R(); return Math.atan2(Math.sin(r.th - g.heading), Math.cos(r.th - g.heading)); };
    const run = (c, n) => { for (let i = 0; i < n; i++) { V.setControls(vid, c); T.simOnly(1); } };
    run({ throttle: 1, steer: 0 }, 240); out.v = V.get(vid).speed; out.straight = f(); run({ throttle: 0.5, steer: 0.8 }, 150); out.turn = f(); run({ throttle: 0.3, steer: 0 }, 300); out.back = f();
    run({ brake: 1 }, 200); out.stillCargo = !!(R() && R().cargo);
    const q = []; const r2 = R(); P.near(r2.hx, r2.hz, 10, q); out.own = q.some((o) => Math.abs(o.x - (r2.hx - Math.sin(r2.th) * 5.35)) < 0.1); // הנגרר שלי לא קיר בשבילי
    Pl.exit(true); T.step(5); q.length = 0; P.near(r2.hx, r2.hz, 10, q); out.wall = q.some((o) => Math.abs(o.x - (r2.hx - Math.sin(r2.th) * 5.35)) < 0.2);
    return out;
  });
  if (r.none) ok(false, 'לא נמצא ראש תורן טעון');
  else {
    ok(r.driver === 'player' && r.free, 'השחקן נוהג בראש התורן, והנמל שחרר אותו'); ok(r.cargo && r.stillCargo, 'אותה מכולה נשארת על הנגרר גם בנסיעה');
    ok(r.v > 4, 'מאיץ עם הנגרר ' + r.v.toFixed(1) + ' מ"ש'); ok(Math.abs(r.straight) < 0.1 && Math.abs(r.turn) > 0.15 && Math.abs(r.back) < Math.abs(r.turn), `ישר ${r.straight.toFixed(2)} · בפנייה ${r.turn.toFixed(2)} · אחרי היישור ${r.back.toFixed(2)}`);
    ok(!r.own && r.wall, 'הנגרר הוא קיר למי שבחוץ, ולא למי שגורר אותו');
  }
}
ok(errs.length === 0, 'אין שגיאות ' + errs.slice(0, 4).join(' | '));
await br.close(); console.log(fails ? `נכשלו ${fails}` : 'הכול עבר'); process.exit(fails ? 1 : 0);

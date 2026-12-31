#!/usr/bin/env node
// כוכב משטרה באמצע משימה שהיעד שלה הוא דלת של מבנה: המשחק ממשיך לרוץ, והדלת של היעד פתוחה (קיפאון ב-3.0.1, מצאה מכונה 155, 30.12).
// הבדיקות של ?test=missions לא רואות את זה, כי שם אין פנים. שימוש: node tests/missions/star_goal.mjs <dist> [m05,m08…]
import { open } from './probe_lib.mjs';
const [a0, a1] = process.argv.slice(2).filter((a) => !a.startsWith('--')), dist = a0 || process.env.TC3D_DIST || 'dist'; let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info === undefined ? '' : ' — ' + JSON.stringify(info)}`); };
const cap = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r('frozen'), ms))]);
const list = a1 ? a1.split(',') : ['m05', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm15', 'm18', 'm21', 'm22', 'm23', 'm24', 'm25', 'm26', 'm27', 'm28', 'm29', 'm30', 'h1', 'h2', 'ss_118', 'ss_bakery', 'ss_book', 'ss_key', 'ss_room7', 'ss_suitcase', 'ss_z_drill'];
let h = null; const start = async () => { h = await open(dist, '&q=low', { width: 640, height: 360 }); }; await start();
for (const id of list) {
  let frozen = null, worst = 0, seen = 0, shut = [];
  for (let i = 0; i < 12 && !frozen; i++) {
    const r = await cap(h.ev(([id, i]) => {
      const T = window.__TC3D, A = T.api, M = A('missions'), RM = A('city').rooms(); if (RM.state() === 'in') RM.exit(); A('police').clear('test'); if (M.active()) M.abort(true); T.stepOnly(4);
      let went; try { went = M.start(id, { force: true, cut: true, from: i }); } catch { return 'end'; } T.stepOnly(20); const a = M.active(); if (went === false || !a || a.id !== id) return 'end';
      A('police').setWanted(2, 'test'); const t0 = performance.now(); M.active(); const one = performance.now() - t0; T.stepOnly(10);
      const b = M.active() || {}, t = b.target, all = RM.places(), hit = t && all.find((p) => p.doors.some((d) => Math.hypot(d.x - t.x, d.z - t.z) < 3));
      return { step: b.stepId, one: +one.toFixed(1), at: hit ? hit.id : null, shut: hit ? hit.shut : '' };
    }, [id, i]), 30000);
    if (r === 'end') break; if (r === 'frozen') { frozen = i; break; }
    seen++; worst = Math.max(worst, r.one); if (r.at && /משטרה/.test(r.shut)) shut.push(r.step + '@' + r.at);
  }
  ok(`${id}: לא קופא עם שני כוכבים`, frozen === null && seen > 0, frozen === null ? { שלבים: seen, 'מ"ש': worst } : { קפא_בשלב: frozen });
  if (frozen === null) ok(`${id}: הדלת של היעד לא נעולה בגלל הכוכבים`, !shut.length, shut.length ? shut : undefined);
  else { cap(h.close(), 5000).catch(() => {}); await start(); }
}
ok('קונסול נקי', !h.errors.length, h.errors.slice(0, 2)); await cap(h.close(), 8000);
console.log(bad ? `נכשלו ${bad} מתוך ${n}` : `הכול עבר (${n})`); process.exit(bad ? 1 : 0);

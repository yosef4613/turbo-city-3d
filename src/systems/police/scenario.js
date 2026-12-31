// משטרה — רצף הבדיקה (?test=police): דטרמיניסטי, רץ לבד עם step().
// עבירה (שתי פגיעות ברכבים) ← כוכב ← מרדף ← הסלמה ל-5 (פגיעות בניידות) ← החזקה עם 8 ניידות ומסוק ← בריחה אמיתית
// (נהג אוטומטי ששובר קו ראייה בפניות) ← ואחר כך "נתפסת": כוכב אחד ועצירה עד שהניידות מקיפות.
// העבירות נשלחות באירועים האמיתיים (traffic:hit, vehicle:collision) — כאילו traffic ו-vehicles דיווחו.
// הנהג האוטומטי משתמש באותו נהג של הניידות (driver.js). רק במצב בדיקה. בלי תנועה — התסריט לא תלוי בפריסה שלה.
import { headingOf, wrapAngle, clamp } from '../../core/util.js';
import { fleeRoute, lanePath, newPilot, followPath, steerTo } from './driver.js';

export function createScenario({ ctx, api, net, units, heliState }) {
  const A = (id) => ctx.api(id);
  const ESC = window.__ESC || null; // tests/police/escape_rate.mjs: { starts: [[x, z]…], level } — מדידת בריחה מכמה נקודות
  const log = [];
  let phase = 'setup', pt = 0, t = 0;
  let pilot = newPilot();
  let goal = null;
  let hits = 0, lastHitT = -99, waitT = 0;
  let busted = null, escaped = null, maxUnits = 0, heliSeen = false, rbSeen = false;
  let hold5 = null;
  let ap = null;
  let start = null; // נקודת ההתחלה (צומת ליד הכיכר) — גם נקודת המעצר
  const off = [];
  const on = (type, fn) => { ctx.on(type, fn); off.push([type, fn]); };
  on('police:busted', (e) => { busted = { t: +t.toFixed(2), fine: e.fine }; });
  on('police:escaped', (e) => { escaped = { t: +t.toFixed(2), prev: e.prev }; });
  on('police:wanted', (e) => note(`כוכבים: ${e.prev} → ${e.level} (${e.reason})`));

  function note(msg) { log.push({ t: +t.toFixed(2), phase, msg }); if (log.length > 120) log.shift(); }
  function go(p) { phase = p; pt = 0; note('שלב: ' + p); }

  function setup() {
    const sq = A('world').poi('city_square') || { x: 2000, z: 2000 };
    // צומת עם 3+ יציאות ליד הכיכר
    let best = null, bd = Infinity;
    for (const n of net.nodesNear(sq.x, sq.z, 500)) {
      if (n.links.length < 3) continue;
      const d = Math.hypot(n.x - sq.x, n.z - sq.z);
      if (d < bd) { bd = d; best = n; }
    }
    best = best || net.nearestNode(sq.x, sq.z, 2000);
    if (!best) return;
    const l = best.links[0];
    const pts = l.edge.a === best.id ? l.edge.pts : [...l.edge.pts].reverse();
    const h = headingOf(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    start = { x: best.x + Math.sin(h) * 4, z: best.z - Math.cos(h) * 4, h };
    A('player').teleport(start.x, start.z, h);
    A('player').setControlEnabled(false);
    // התסריט לא תלוי בפריסת התנועה (r3-car-types, לבקשת המתאם): כל שינוי בתמהיל התנועה שינה את מה שעל הכביש, ובחלק
    // מהפריסות הניידות לא הגיעו בזמן. כאן — בלי תנועה (רק ב-?test=police; המשטרה במשחק לא משתנה). העבירות נשלחות באירועים
    // ממילא (traffic:hit), כך שהתנועה לא נחוצה לתסריט.
    const T = A('traffic');
    if (T && T.setDensity) T.setDensity(0);
    if (T && T.clearArea) note(`תנועה פונתה: ${T.clearArea(best.x, best.z, 6000)} רכבים`);
    note(`התחלה בצומת ${best.id}`);
  }

  // הנהג האוטומטי: מסלול "בורח" צומת אחרי צומת (בלי פניות פרסה), מחושב מחדש כל 2.5 שנ׳ —
  // בשלב הבריחה: הרחק ממרכז הכובד של הניידות, עם פיתול לסירוגין כדי לשבור קו ראייה
  function drive(P, dt, vT, corner = 12, boost = false) {
    const vid = A('player').vehicle();
    if (!vid) return;
    const v = A('vehicles').get(vid);
    if (!v) return;
    if (!pilot.path || t - pilot.pathT > 2.5 || pilot.pi > pilot.path.length - 4) {
      let away = v.heading;
      if (phase === 'escape') {
        let sx = 0, sz = 0, n = 0;
        for (const u of units.values()) { if (u.role === 'leave') continue; sx += u.cur.x; sz += u.cur.z; n++; }
        if (n) away = headingOf(P.x - sx / n, P.z - sz / n);
        away += Math.floor(t / 6) % 2 ? 0.8 : -0.8;
      }
      // מרחק מהשוליים של העיר: פונים פנימה
      const cx = 2000 - v.x, cz = 2000 - v.z;
      if (Math.hypot(cx, cz) > 1500) away = headingOf(cx, cz);
      pilot.path = fleeRoute(net, v.x, v.z, v.heading, away, 450, phase === 'escape' ? 1.4 : 0.7);
      if (ESC && pilot.path) pilot.path = lanePath(pilot.path, 1.2, 8);
      pilot.pi = 0;
      pilot.pathT = t;
      goal = pilot.path ? { x: pilot.path[pilot.path.length - 1][0], z: pilot.path[pilot.path.length - 1][1] } : { x: v.x, z: v.z };
    }
    const look = ESC ? clamp(6 + Math.abs(v.speed) * 0.4, 7, 18) : clamp(8 + Math.abs(v.speed) * 0.45, 8, 28);
    // תאוטה "של נהג": 6.5 מ"ש² (הפיזיקה האמיתית לא תמיד בולמת חזק יותר במהירות גבוהה)
    const f = followPath(pilot, v, look, corner, 5.5) || { x: goal.x, z: goal.z, cap: null };
    // מחסום לפנים: מאטים ומכוונים למעבר הצר שהוא משאיר (כמו שחקן — לא נכנסים בו ב-130 קמ"ש)
    let tx = f.x, tz = f.z, cap = f.cap;
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    let rbd = null;
    for (const u of units.values()) {
      if (u.role !== 'block' || !u.rb) continue;
      const rb = u.rb;
      const along = (rb.x - v.x) * fx + (rb.z - v.z) * fz;
      rbd = [Math.round(along), +Math.cos(rb.h - v.heading).toFixed(2), Math.round((rb.x - v.x) * Math.cos(v.heading) + (rb.z - v.z) * Math.sin(v.heading))];
      if (along < -2 || along > 150 || Math.abs(Math.cos(rb.h - v.heading)) < 0.5) continue;
      const lat = (rb.x - v.x) * Math.cos(v.heading) + (rb.z - v.z) * Math.sin(v.heading);
      if (Math.abs(lat) > 12) continue;
      const gx = rb.gx, gz = rb.gz;
      if (along < 40) { tx = gx + fx * 6; tz = gz + fz * 6; }
      const vSafe = Math.sqrt(9 * 9 + 2 * 4 * Math.max(0, along - 14));
      cap = cap == null ? vSafe : Math.min(cap, vSafe);
      break;
    }
    const c = steerTo(pilot, v, { tx, tz, vT, dt, cap, corner, boostOk: boost && cap == null });
    A('vehicles').setControls(vid, c);
    ap = { rbd, capR: cap == null ? null : Math.round(cap), cap: Math.round(f.cap ?? -1), goal: [Math.round(goal.x), Math.round(goal.z)], pi: pilot.pi, n: pilot.path ? pilot.path.length : 0, c: [+c.throttle.toFixed(2), +c.brake.toFixed(2), +c.steer.toFixed(2), c.boost] };
  }

  function stop() {
    const vid = A('player').vehicle();
    const v = vid && A('vehicles').get(vid);
    if (v) A('vehicles').setControls(vid, v.speed > 0.8 ? { brake: 1 } : { handbrake: 1 });
  }

  function nearestUnit(P, rammable = false) {
    let best = null, bd = Infinity;
    for (const u of units.values()) {
      if (u.role === 'leave' || u.role === 'block') continue;
      const d = Math.hypot(u.cur.x - P.x, u.cur.z - P.z);
      if (rammable && d < 8 && (u.cur.x - P.x) * Math.sin(P.heading) - (u.cur.z - P.z) * Math.cos(P.heading) < 0) continue;
      if (d < bd) { bd = d; best = u; }
    }
    return best ? { u: best, d: bd } : null;
  }

  // מדידה נקייה: 5 כוכבים מכמה נקודות התחלה; תקוע במשהו קבוע בלי ניידת ליד — חוזר לכביש
  const CR = ESC ? (ESC.runs = []) : []; let copT = -99; on('vehicle:collision', (e) => { if (e.vid === A('player').vehicle() && e.otherVid && units.has(e.otherVid) && e.impulse !== 9) copT = t; }); let ck = -1, cr = null, cs = 0, setUp = false;
  function cleanRun(dt, P) {
    const L = ESC.starts; if (!setUp) { setup(); setUp = true; }
    const near = () => { const d = []; for (const u of units.values()) if (u.role !== 'leave' && u.role !== 'block') d.push(Math.hypot(u.cur.x - P.x, u.cur.z - P.z)); return d.sort((x, y) => x - y); };
    if (!cr || (cr.res && pt > 4)) {
      ck++; if (ck >= L.length) { ESC.done = true; return; }
      const n = net.nearestNode(L[ck][0], L[ck][1], 300), l = n.links[0], pts = l.edge.a === n.id ? l.edge.pts : [...l.edge.pts].reverse(), h = headingOf(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
      api.clear && api.clear('test'); const vid = A('player').vehicle(); if (vid && A('vehicles').repair) A('vehicles').repair(vid);
      A('player').teleport(n.x + Math.sin(h) * 4, n.z - Math.cos(h) * 4, h); pilot = newPilot(); busted = escaped = null; cs = 0; pt = 0; phase = 'hold5'; api.setWanted(ESC.level || 5, 'test');
      CR.push(cr = { k: ck, res: null, sec: 0, crash: 0, n: 0, us: 0, seen: 0, d2: 0, low: 5, ph: 'hold' }); return;
    }
    if (cr.res) { drive(P, dt, 10); return; }
    const hold = cr.ph === 'hold';
    drive(P, dt, hold ? 18 : 30, hold ? 10 : 9, false);
    if (hold && pt > 15) { cr.ph = 'run'; phase = 'escape'; pt = 0; }
    const d = near(), lv = api.wanted();
    if (!hold) { cr.n++; let k = 0; for (const u of units.values()) if (u.sees) k++; cr.us += k; if (k) cr.seen++; cr.d2 += Math.min(400, d.length > 1 ? d[1] : 400); if (lv && lv < cr.low) cr.low = lv; }
    if (Math.abs(P.speed) < 1.5) cs += dt; else cs = 0;
    if (cs > 1.2 && t - copT > 3) { cs = 0; cr.crash++; const r = net.nearestRoad(P.x, P.z, 80); if (r) { const e = r.edge.pts, i = Math.max(1, r.i || 1), h = headingOf(e[i][0] - e[i - 1][0], e[i][1] - e[i - 1][1]); A('player').teleport(r.x, r.z, h); pilot = newPilot(); } }
    const end = (x) => { cr.res = x; cr.sec = Math.round(pt); pt = 0; phase = 'calm2'; };
    if (busted) end(hold ? 'נעצר מוקדם' : 'נעצר'); else if (escaped) end('ברח'); else if (!hold && lv === 0 && pt > 1) end('ברח'); else if (pt > 200) end('נגמר');
  }

  return {
    update(dt, P) {
      t += dt;
      pt += dt;
      if (!P) return;
      maxUnits = Math.max(maxUnits, api.units());
      if (ESC) { cleanRun(dt, P); return; }
      switch (phase) {
        case 'setup':
          setup();
          go('calm');
          break;
        case 'calm':
          drive(P, dt, 13);
          if (pt >= 2) go('offense');
          break;
        case 'offense': {
          drive(P, dt, 13);
          const vid = A('player').vehicle();
          // r3-police-fair: פגיעה ברכב = 3 חום (מעל 25 קמ"ש) — 4 פגיעות מהירות → כוכב
          if (hits < 4 && pt > 0.1 + hits * 0.3) { hits++; ctx.emit('traffic:hit', { vid, aiVid: 'scn' + hits, impulse: 9 }); note('פגיעה ברכב ' + hits); }
          if (hits >= 4 && pt > 1.5) { note(`רמה אחרי העבירה: ${api.wanted()}`); hits = 0; go('chase'); }
          break;
        }
        case 'chase': {
          drive(P, dt, 9);
          const n = nearestUnit(P);
          if ((n && n.d < 45 && n.u.sees && pt > 8) || pt > 45) { note(`מרדף: ${api.units()} ניידות, הקרובה ${n ? Math.round(n.d) : '-'} מ'`); go('escalate'); }
          break;
        }
        case 'escalate': {
          drive(P, dt, 16);
          // "נגיחה" בניידת: ניידת שלפניו או רחוקה (ניידת צמודה מאחור שנכנסת בו — זו לא עבירה שלו)
          const n = nearestUnit(P, true);
          waitT += dt;
          if (n && (n.d < 45 || waitT > 8) && t - lastHitT > 2.5 && api.wanted() < 5) {
            lastHitT = t;
            waitT = 0;
            const vid = A('player').vehicle();
            ctx.emit('vehicle:collision', { vid, other: 'vehicle', otherVid: n.u.vid, impulse: 9, x: P.x, z: P.z });
            note(`נגיחה בניידת ${n.u.vid} (${Math.round(n.d)} מ')`);
          }
          if (api.wanted() >= 5) go('hold5');
          if (pt > 90) { note('הסלמה: פג הזמן'); go('escape'); }
          break;
        }
        case 'hold5': {
          drive(P, dt, 18);
          let rb = 0;
          for (const u of units.values()) if (u.role === 'block') rb++;
          if (rb) rbSeen = true;
          if (hold5 == null) hold5 = { units: 0 };
          hold5.units = Math.max(hold5.units, units.size);
          if ((units.size >= 8 && pt > 6) || pt > 40) { note(`בשיא: ${units.size} ניידות, מחסום: ${rbSeen ? 'כן' : 'לא'}`); go('escape'); }
          break;
        }
        case 'escape':
          drive(P, dt, 38, 11, true);
          if (escaped && escaped.t >= t - pt) { note('ברח!'); go('calm2'); }
          else if (api.wanted() === 0) { note('יצא מהמרדף בלי בריחה (נתפס?)'); go('calm2'); }
          if (pt > 300) { note('בריחה: פג הזמן'); go('calm2'); }
          break;
        case 'calm2':
          // יורדים מהמהירות בהדרגה (נסיעה ב-38 מ"ש ואז בלימה חדה בפנייה — התרסקות)
          drive(P, dt, Math.max(12, 30 - pt * 6));
          if (pt > 5) {
            // המעצר — תמיד באותה נקודה (הצומת של ההתחלה, ליד הכיכר): הבריחה נגמרת בכל פעם במקום אחר (לפי התנועה,
            // הפיזיקה), ובחלק מהמקומות הניידות לא הגיעו בזמן. כך "נתפסת" בודק את המעצר — לא את המקום שבו הבריחה נגמרה
            if (start) A('player').teleport(start.x, start.z, start.h);
            busted = null; api.setWanted(1, 'test'); note('כוכב אחד — עוצרים (בצומת של ההתחלה)'); go('bust');
          }
          break;
        case 'bust':
          stop();
          if (busted) { note(`נתפס, קנס ${busted.fine}`); go('done'); }
          if (pt > 120) { note('מעצר: פג הזמן'); go('done'); }
          break;
        case 'done':
          stop();
          break;
        default:
      }
      if (heliState()) heliSeen = true;
    },
    snapshot: () => ({ phase, t: +t.toFixed(2), log: log.slice(), busted, escaped, maxUnits, heliSeen, rbSeen, hold5, ap }),
    dispose() { for (const [type, fn] of off) ctx.off(type, fn); },
  };
}

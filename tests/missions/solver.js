// "שחקן בדיקה" שרץ בתוך הדף (page.evaluate): מתחיל משימה ופותר את כל השלבים — טלפורט אל המטרה, כניסה/יציאה מרכב,
// ספירה לאחור, נקודות ביקורת, מרדף ומעקב "אמיתיים" (נוסעים ליד המטרה), קפיצה (נסיעה אל הרמפה), ו-trigger רק כשאין ברירה.
// מחזיר {ok, steps:[...], forced:[...], why}. הקובץ נטען כטקסט ומוזרק לדף.
window.__solveMission = function solveMission(id, opts) {
  opts = opts || {};
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), POL = T.api('police');
  const out = { id, ok: false, steps: [], forced: [], natural: 0, why: '', failed: [], premature: [] };
  const seen = [];
  let seq = opts.sinceSeq != null ? opts.sinceSeq : (T.events(1)[0] || { seq: 0 }).seq;
  const pull = () => { for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; seen.push(e); } };
  // משימה קודמת השאירה אותנו בתוך מבנה (טלפורט לא יוצא ממנו) — יוצאים לפני שמתחילים
  { const C = T.api('city'); const RM = C && C.rooms ? C.rooms() : null; if (!opts.noStart && RM && RM.inside && RM.inside()) { RM.exit('main'); T.step(30); } }
  if (!opts.noStart) {
    const ok = opts.viaG ? (T.input.tap('mission'), !!M.active()) : M.start(id, { force: true });
    if (!ok) { out.why = 'start'; return out; }
  }
  const step0 = T.state().tick;
  // טלפורט (ברכב שאינו סירה — לא לתוך מים: על גשר הטלפורט מניח על הקרקע שמתחת, בנהר)
  const tp = (t, h, center, r0) => {
    const p = P.position();
    const hh = h != null ? h : p.heading;
    P.teleport(t.x, t.z, hh);
    const vid = P.vehicle();
    if (!vid) return;
    T.step(2);
    // טלפורט אל גשר מטיח את הרכב בסיפון — נזק של הבדיקה, לא של המשחק (שחקן לא מטלפרט): מתקנים
    { const cv = V.get(vid); if (cv && (cv.damage || 0) > 0.5) V.repair(vid); }
    const tm = V.telemetry(vid);
    if (!tm || tm.kind === 'boat') return;
    // קרקע יבשה הכי קרובה סביב היעד (עד 60 מ' — כך שמעקב/מרדף לא מאבדים את המטרה)
    const c = center || t;
    for (let r = r0 || 15; r <= (r0 || 15) + 45 && V.telemetry(vid).inWater; r += 9) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        P.teleport(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, hh);
        T.step(2);
        if (!V.telemetry(vid).inWater) return;
      }
    }
  };
  let last = '', same = 0, guard = 0, lastTg = null;

  const premature = [];
  while (guard++ < (opts.guard || 6000)) {
    pull();
    const a = M.active();
    if (!a) break;
    if (T.state().tick - step0 > (opts.maxTicks || 60 * 600)) { out.why = 'יותר מדי זמן משחק: ' + JSON.stringify(a); out.ticks = T.state().tick - step0; return out; }
    if (a.id !== id) { out.why = 'אחרת פעילה: ' + a.id; return out; }
    // untilPhase (בדיקות): עוצרים כשהשלב הפנימי מגיע לשלב מסוים (למשל 'drop' — הכול הועמס ויוצאים לדרך)
    if (opts.untilPhase && a.phase === opts.untilPhase && !a.need && (!opts.untilStep || a.stepId === opts.untilStep)) { out.ok = true; out.at = a; pull(); out.acts = seen.filter((e) => e.type === 'mission:action').map((e) => ({ seq: e.seq, ...e.payload })); return out; }
    if (opts.untilStep && !opts.untilPhase && a.stepId === opts.untilStep && !a.need && !a.intro) { out.ok = true; out.at = a; pull(); out.acts = seen.filter((e) => e.type === 'mission:action').map((e) => ({ seq: e.seq, ...e.payload })); return out; }
    if (opts.onlyStep && a.stepId !== opts.onlyStep) { out.why = 'השלב נגמר'; return out; } // guard.mjs: לא ממשיכים לשלב הבא
    const key = a.stepId + '|' + (a.phase || '') + '|' + (a.need || '') + (a.intro ? '|intro' : '');
    { const line = key + ' · ' + a.objective + (P.vehicle() ? ' · ברכב' : ' · ברגל'), H = window.__solveHist = window.__solveHist || []; if (H[H.length - 1] !== line) { H.push(line); if (H.length > 8) H.shift(); } } // למה נתקעו: מה היה לפני
    if (key !== last) {
      out.steps.push(key);
      last = key;
      same = 0;
      // בדיקה: השלב לא נגמר מעצמו בלי שהשחקן עשה משהו
      if (opts.checkWait && !a.intro && !a.need && ['drive_to', 'deliver', 'collect', 'boat_to'].includes(a.type) && a.target) {
        const p = P.position();
        if (Math.hypot(p.x - a.target.x, p.z - a.target.z) > (a.target.radius || 15) + 30) {
          T.step(90);
          const b = M.active();
          if (!b || b.stepId !== a.stepId || (b.phase || '') !== (a.phase || '')) premature.push(key);
        }
      }
    } else same++;
    if (same > (opts.patience || 400)) {
      out.forced.push(key);
      { const p = P.position(), cars = V.list().filter((v) => Math.hypot(v.x - p.x, v.z - p.z) < 14).map((v) => [v.id, v.type, v.driver, +v.x.toFixed(1), +v.z.toFixed(1), +v.heading.toFixed(2)]); (out.stuckAt = out.stuckAt || []).push({ key, hist: window.__solveHist.slice(), objective: a.objective, target: a.target, me: [+p.x.toFixed(1), +p.z.toFixed(1), p.y != null ? +p.y.toFixed(2) : null, P.mode()], cars }); } // למה נתקעו
      M.trigger('force');
      same = 0;
      continue;
    }
    if (a.intro) { T.step(20); continue; }
    if (a.stepId === 'g5.s5' && a.phase === 'fin') { T.step(60); continue; } // הכתוביות (עד 4 דקות) — רק מחכים
    if (a.need === 'foot') { P.exit(); T.step(2); continue; }
    if (a.need === 'role' || a.need === 'vehicle') {
      let vid = a.needVid;
      const p = P.position();
      if (!vid) vid = V.nearest(p.x, p.z, 30) || V.spawn('sedan', { x: p.x + 4, z: p.z, heading: p.heading }, { driver: 'none' });
      const v = V.get(vid);
      if (P.vehicle()) P.exit();
      P.teleport(v.x + 1.2, v.z, v.heading);
      T.step(1);
      P.enter(vid);
      T.step(2);
      continue;
    }
    // מיני־משחק / קטע של פרק (phase שמתחיל ב-mini): פותרים דרך manual(…, 'solve')
    if (a.phase && /^mini/.test(a.phase)) { M.trigger('solve'); T.step(10); continue; }
    if (a.type === 'ch3_fishing' && !a.need) { M.trigger('solve'); T.step(40); continue; } // m12: הדיג עם נחום (במקשים — fish_story.mjs)
    // הפעולות של הפרקים (רדיו, צופר, החזקה): כמו שחקן
    if (/^R — /.test(a.objective)) { T.step(10); T.input.tap('radio'); T.step(10); continue; }
    if (/^H — /.test(a.objective)) { T.input.hold('horn'); T.step(4); T.input.release('horn'); T.step(4); continue; }
    // מבנה עם פנים (city.rooms): שחקן אמיתי נכנס בהליכה בדלת; כאן — RM.enter. טעינת הפנים אסינכרונית, לכן
    // הפותר מחזיר אז Promise (מי שקורא — await). בפנים: למשרד, ולהנחה של התיק אצל אלון — הפעולה 'evidence'
    { const RM = !opts.noRoom && T.api('city') && T.api('city').rooms && T.api('city').rooms();
      if (RM && RM.door && RM.where) {
        const want = id !== 'm18' ? null : /היכנס למחסן|[לה]משרד של יעקב/.test(a.objective) && RM.door('port') ? 'port' : /למשרד של אלון|למטה עם התיק|לקומה 2, לאלון/.test(a.objective) && RM.door('police') ? 'police' : null;
        if (want && !RM.inside()) {
          if (P.vehicle()) { P.exit(); T.step(20); }
          return (async () => {
            const from = RM.state(), t0 = performance.now(); let got = '…', nn = 0; Promise.resolve(RM.enter(want)).then((v) => { got = v; }, (e) => { got = String(e); });
            for (let i = 0; i < 450 && !RM.inside(); i++) { await new Promise((r) => setTimeout(r, 200)); T.step(3); nn = i; }
            if (!RM.inside()) (window.__solveHist = window.__solveHist || []).push(`הכניסה ל-${want} לא הצליחה: לפני ${from}, החזירה ${got}, עכשיו ${RM.state()}, ${nn} סיבובים, ${Math.round(performance.now() - t0)} מ"ש, משטרה ${T.api('police').wanted()}, ${JSON.stringify(RM.error ? RM.error() : '')}`);
            const r = await window.__solveMission(id, { ...opts, noStart: true, sinceSeq: seq, noRoom: !RM.inside() });
            r.steps = out.steps.concat(r.steps); r.forced = out.forced.concat(r.forced); if (out.stuckAt) r.stuckAt = out.stuckAt.concat(r.stuckAt || []);
            return r;
          })();
        }
        if (want === 'police' && a.phase === 'place') { RM.walkTo(-11.9, -4.2, Math.PI, 1); T.step(20); RM.run('evidence'); T.step(420); continue; }
        if (want === 'port' && RM.room() !== 'office') { RM.walkTo(-1.5, -1.6, -Math.PI / 2, 0); T.step(30); continue; }
        if (want) { T.step(10); continue; }
        // כל מבנה אחר עם פנים: המטרה היא הדלת שלו ולא קרה כלום — נכנסים (פעם אחת לכל שלב פנימי), ובפנים עושים את הפעולה של
        // המשימה (המזהה שלה מתחיל ב-"mNN_"). בלי פעולה כזאת — המטרה עצמה בתוך המבנה (המגדלור), או שיוצאים אליה בטלפורט
        if (!/^m(2[1-9]|30)$/.test(id)) { /* פרקים 1–4 והעבודות: הפותר נשאר סינכרוני */ } else if (RM.inside()) {
          // RM.run לא בודק when — לכן קודם עומדים שם, ומפעילים רק אם זו הפעולה שהשחקן רואה (RM.near)
          let did = false;
          for (const q of RM.actions()) {
            if (!String(q.id).startsWith(id + '_')) continue;
            if (RM.near() !== q.id) { const w = RM.pos(); RM.walkTo(q.x, q.z, undefined, q.storey); T.step(3); /* החדר שעומדים בו מתעדכן רק בצעד */ if (RM.near() !== q.id) { RM.walkTo(w.x, w.z, w.yaw, w.storey); T.step(1); continue; } }
            T.step(5); RM.run(q.id); T.step(60); did = true; break;
          }
          if (did) continue;
          // הפעולה קיימת אבל עוד לא זמינה: האנשים בחדר נטענים ב-Promise — נותנים לדפדפן זמן אמת וממשיכים
          if (same > 6 && (opts.waited || 0) < 40 && RM.actions().some((q) => String(q.id).startsWith(id + '_'))) {
            return (async () => {
              await new Promise((r) => setTimeout(r, 250)); T.step(5);
              const r = await window.__solveMission(id, { ...opts, noStart: true, sinceSeq: seq, waited: (opts.waited || 0) + 1 });
              r.steps = out.steps.concat(r.steps); r.forced = out.forced.concat(r.forced); if (out.stuckAt) r.stuckAt = out.stuckAt.concat(r.stuckAt || []);
              return r;
            })();
          }
          if (!a.target && /^[^·]*(^|[ !])צא מ/.test(a.objective) && same > 2) { RM.exit(); T.step(90); continue; }
          if (a.type !== 'alon_desk' && !a.target && a.type !== 'scene' && a.type !== 'talk' && same > 20) { RM.exit(); T.step(60); continue; }
        } else if (a.target && same > 4 && !(opts.entered || '').includes(key + ';')) {
          const pl = RM.places().find((b) => b.doors.some((d) => !d.hidden && Math.hypot(d.x - a.target.x, d.z - a.target.z) < 2.5));
          if (pl) {
            if (P.vehicle()) { P.exit(); T.step(20); }
            return (async () => {
              RM.enter(pl.id);
              for (let i = 0; i < 450 && !RM.inside(); i++) { await new Promise((r) => setTimeout(r, 200)); T.step(3); }
              const r = await window.__solveMission(id, { ...opts, noStart: true, sinceSeq: seq, entered: (opts.entered || '') + key + ';' });
              r.steps = out.steps.concat(r.steps); r.forced = out.forced.concat(r.forced); if (out.stuckAt) r.stuckAt = out.stuckAt.concat(r.stuckAt || []);
              return r;
            })();
          }
        }
      }
    }
    const tg = a.target;
    switch (a.type) {
      case 'talk':
        if (/^[EF] — /.test(a.objective)) M.trigger('interact');
        if (a.phase === 'walk' && tg) { P.teleport(tg.x + 1.6, tg.z, 0); T.step(3); break; } // ניגשים אל הדמות
        T.step(15);
        break;
      case 'garage_build': // לוחצים פעם אחת ונותנים לפעולה להיגמר (לחיצה חוזרת מאפסת את מפתח המומנט)
        if (tg) { tp(tg); T.step(20); }
        if (/^F — /.test(a.objective)) { M.trigger('interact'); T.step(300); } else T.step(30);
        break;
      case 'photo_shoot': {
        // צילום (jobs/photo.js): מגיעים, מסתובבים אל הנושא ומצלמים
        if (a.phase === 'go' && tg) { tp(tg); T.step(4); break; }
        if (a.phase === 'aim') {
          const sb = window.__TC3D_PHOTO && window.__TC3D_PHOTO();
          // מסתירים — כמה צעדים הצידה, כמו שחקן
          if (sb && Number.isFinite(sb.x)) { const p = P.position(), k = same % 12, ang = (k * Math.PI) / 3, r = sb.state === 'hidden' ? 4 + k : 0, x = p.x + Math.cos(ang) * r, z = p.z + Math.sin(ang) * r; P.teleport(x, z, Math.atan2(sb.x - x, -(sb.z - z))); }
          T.step(30);
        }
        if (/^F — /.test((M.active() || {}).objective || '')) M.trigger('interact');
        T.step(15);
        break;
      }
      case 'wait_time':
        if (tg) { tp(tg); T.step(3); } else if (/G — /.test(a.objective)) { T.input.tap('mission'); T.step(3); } else T.step(30);
        break;
      case 'chase': {
        if (/★/.test(a.objective)) { POL.clear('test'); T.step(5); break; }
        if (!tg) { T.step(10); break; }
        if (a.objective && /מ'/.test(a.objective)) {
          // רודפים: נצמדים למטרה (8 מ' מאחוריה)
          const vid = V.nearest(tg.x, tg.z, 6);
          const v = vid && V.get(vid);
          const h = v ? v.heading : 0;
          P.teleport(tg.x - Math.sin(h) * 8, tg.z + Math.cos(h) * 8, h);
          { const mv = P.vehicle(), c = mv && V.get(mv); if (c && (c.damage || 0) > 0.5) V.repair(mv); } // הטלפורט מטיח את הרכב בסיפון הגשר (m24) — נזק של הבדיקה
          T.step(10);
          // המטרה מתקדמת (m24: היא נעצרת רק במחסום) — זו לא "תקיעה"
          if (lastTg && Math.hypot(lastTg.x - tg.x, lastTg.z - tg.z) > 1) same = 0;
          lastTg = { x: tg.x, z: tg.z };
        } else { tp(tg); T.step(4); }
        break;
      }
      case 'tail':
        if (a.phase === 'park') { if (tg) tp(tg); T.step(30); break; } // המשאית הגיעה: חונים
        // falls through
      case 'follow': {
        if (!tg) { T.step(10); break; }
        const vid = V.nearest(tg.x, tg.z, 6);
        const v = vid && V.get(vid);
        const h = v ? v.heading : 0;
        const back = tg.max ? Math.max((tg.min || 0) + 12, Math.min(tg.max * 0.5, 50)) : 50;
        tp({ x: tg.x - Math.sin(h) * back, z: tg.z + Math.cos(h) * back }, h, tg, Math.max(back, (tg.min || 0) + 8));
        // המטרה מתקדמת — זו לא "תקיעה"
        if (lastTg && Math.hypot(lastTg.x - tg.x, lastTg.z - tg.z) > 3) same = 0;
        lastTg = { x: tg.x, z: tg.z };
        T.step(50);
        break;
      }
      case 'race':
        if (a.phase === 'gather') { tp(tg); T.step(3); }
        else if (a.phase === 'count') T.step(60);
        else if (/\d+ \/ \d+/.test(a.objective)) {
          // דריפט: סיבובים בתוך האזור
          // סיבובים במקום (עם בלם יד לרגע): חוזרים למרכז רק כשיוצאים מהאזור
          // מגרש פתוח בתוך האזור (opts.driftSpot), לא המרכז שבין המכולות; חוזרים אליו כשנתקעים או מתרחקים
          // משאית/גרר/אמבולנס לא מחליקים — לדריפט לוקחים מכונית (כמו שחקן)
          if (same === 0) { const cv = V.get(P.vehicle() || ''); if (!cv || /tow|truck|ambulance|bus|firetruck/.test(cv.type)) { const sp0 = opts.driftSpot || tg; if (P.vehicle()) { P.exit(); T.step(40); } const nv = V.spawn('sedan', { x: sp0.x, z: sp0.z, heading: 0 }); P.teleport(sp0.x + 3, sp0.z, 0); T.step(2); if (nv) P.enter(nv); T.step(40); } }
          { const sp = opts.driftSpot || tg; const pp = P.position(); const pv = V.get(P.vehicle() || ''); const slow = pv && Math.abs(pv.speed) < 2 && same % 8 === 0;
            if (same < 3 || slow || Math.hypot(pp.x - sp.x, pp.z - sp.z) > Math.min(60, (tg.radius || 40) * 0.7)) { tp(sp); T.step(2); } }
          T.input.hold('up'); T.input.hold('right'); T.step(20); T.input.hold('handbrake'); T.step(6); T.input.release('handbrake'); T.step(10); T.input.release('up'); T.input.release('right');
        } else if (tg) { tp(tg, tg.heading); T.step(3); }
        else T.step(5);
        break;
      case 'stunt': {
        // נוסעים אל הרמפה מ-160 מ', עם ניטרו
        // כמו שחקן: G לנקודת התנופה שעל הכביש, ואז גז וניטרו ישר לאמצע הרמפה (עד 3 ניסיונות; אחר כך — מ-250 מ' בקו ישר, לקפיצות בלי נקודת תנופה)
        if (tg && tg.heading != null && !opts.noG && (out.gTry = (out.gTry || 0) + 1) <= 3) {
          const cv = V.get(P.vehicle() || '');
          if (!opts.noSport && !(cv && cv.type === 'sport')) { const pp = P.position(); if (cv) { P.exit(); T.step(40); } const sv = V.spawn('sport', { x: pp.x, z: pp.z, heading: pp.heading }); if (sv) { if (cv) V.despawn(cv.id); P.teleport(pp.x + 2, pp.z, pp.heading); T.step(2); P.enter(sv); T.step(40); } }
          const q0 = P.position(); T.input.tap('mission'); T.step(40);
          const q1 = P.position();
          if (Math.hypot(q1.x - q0.x, q1.z - q0.z) > 5 || Math.hypot(q1.x - tg.x, q1.z - tg.z) < 160) {
            { const cv2 = P.vehicle(); if (cv2 && V.get(cv2).damage > 0.2) V.repair(cv2); }
            const h0 = q1.heading, ax = Math.sin(tg.heading), az = -Math.cos(tg.heading);
            T.input.hold('up'); T.input.hold('boost');
            for (let k = 0; k < 400; k++) {
              T.step(2);
              const a2 = M.active(); if (!a2 || a2.stepId !== a.stepId) break;
              const q = P.position(), al = (q.x - tg.x) * ax + (q.z - tg.z) * az;
              if (al > 90) break;
              // מכוונים לנקודה על ציר הרמפה, 18 מ' קדימה (לפני הרמפה — אל תחילתה)
              const t2 = al < -20 ? { x: tg.x - ax * 6, z: tg.z - az * 6 } : { x: tg.x + ax * (al + 18), z: tg.z + az * (al + 18) };
              const want = Math.atan2(t2.x - q.x, -(t2.z - q.z)), er = Math.atan2(Math.sin(want - q.heading), Math.cos(want - q.heading));
              if (er < -0.03) { T.input.hold('left'); T.input.release('right'); } else if (er > 0.03) { T.input.hold('right'); T.input.release('left'); } else { T.input.release('left'); T.input.release('right'); }
              if (k > 200 && Math.abs(q.kmh || 0) < 3) break;
            }
            for (const kk of ['up', 'boost', 'left', 'right']) T.input.release(kk);
            T.input.hold('down'); T.step(60); T.input.release('down'); T.step(90);
            break;
          }
        }
        if (tg) {
          const h = tg.heading != null ? tg.heading : P.position().heading;
          // קפיצה אמיתית צריכה מהירות מלאה: מכונית ספורט, תנופה של 250 מ'
          const sx = tg.x - Math.sin(h) * 250, sz = tg.z + Math.cos(h) * 250;
          if (!opts.noSport && !(P.vehicle() && V.get(P.vehicle()) && V.get(P.vehicle()).type === 'sport')) {
            const prev = P.vehicle();
            if (prev) { P.exit(); T.step(40); V.teleport(prev, { x: sx + Math.cos(h) * 30, z: sz + Math.sin(h) * 30, heading: h }); } // לא להשאיר אותו על כביש התנופה
            // אם אי אפשר ליצור רכב (מגבלת רכבים) — חוזרים לרכב הקודם, לא נשארים ברגל
            const sv = V.spawn('sport', { x: sx, z: sz, heading: h }) || (prev && V.get(prev) ? (V.teleport(prev, { x: sx, z: sz, heading: h }), prev) : null);
            P.teleport(sx + 3, sz, h); T.step(2); if (sv) P.enter(sv); T.step(40);
          }
          // כביש התנופה פנוי מתנועה (במצב בדיקה בלבד): רכב AI בדרך הופך את הקפיצה לתלויה במזל (r3-companion-riders —
          // הנוסעים האמיתיים מאריכים את m05/m07 בכמה שניות, ותנועה אחרת חסמה את הרמפה ב-m14)
          { const TR = T.api('traffic'); if (TR && TR.clearArea) for (const k of [0, 0.5, 1]) TR.clearArea(sx + (tg.x - sx) * k, sz + (tg.z - sz) * k, 110); }
          P.teleport(sx, sz, h);
          T.input.hold('up'); T.input.hold('boost');
          for (let k = 0; k < 300 && M.active() && M.active().stepId === a.stepId; k++) { T.step(5); { const pq = P.position(); if ((pq.x - tg.x) * Math.sin(h) - (pq.z - tg.z) * Math.cos(h) > 80) break; } const pv = V.get(P.vehicle() || ''); if (pv) { const lat = (pv.x - tg.x) * Math.cos(h) + (pv.z - tg.z) * Math.sin(h); const want = h - Math.atan(lat / 35); let e = want - pv.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); const far = Math.hypot(tg.x - pv.x, tg.z - pv.z) > 8; T.input[far && e < -0.03 ? 'hold' : 'release']('left'); T.input[far && e > 0.03 ? 'hold' : 'release']('right'); } }
          T.input.release('left'); T.input.release('right');
          T.input.release('up'); T.input.release('boost');
        } else T.step(5);
        break;
      }
      case 'tow': {
        // גרר: נעמדים בגב הגרר מול חזית הרכב התקוע (כמו שחקן), E לחיבור; במוסך — E להורדה
        if (/^[EF] — /.test(a.objective)) { M.trigger('interact'); T.step(10); break; }
        if (a.phase === 'drive' && tg) {
          const cid = V.nearest(tg.x, tg.z, 6, (v) => v.id !== P.vehicle());
          const c = cid && V.get(cid);
          const tv = V.get(P.vehicle() || '');
          if (c && tv) {
            const dd = ((V.spec(c.type) || {}).len || 4.5) / 2 + ((V.spec(tv.type) || {}).len || 6.8) / 2 + 1.6;
            P.teleport(c.x + Math.sin(c.heading) * dd, c.z - Math.cos(c.heading) * dd, c.heading);
            T.step(30);
            break;
          }
        }
        if (tg) { tp(tg); T.step(8); } else T.step(10);
        break;
      }
      case 'collect':
        if (/^[EF] — /.test(a.objective)) { M.trigger('interact'); T.step(10); break; }
        if (tg) { tp(tg); T.step(/הוו/.test(a.objective) ? 60 : 4); } else T.step(5);
        break;
      case 'scene':
        // במה: הולכים/נוסעים למטרה; "F — החזק" — בלי מקש פיזי ההחזקה מתקדמת לבד; צילומים ושיחות — רק ממתינים (לא "תקיעה")
        if (/^F — /.test(a.objective)) { M.trigger('interact'); T.step(20); } else if (tg) { tp(tg); T.step(8); } else { M.trigger('interact'); T.step(20); same = Math.max(0, same - 0.6); }
        break;
      default:
        if (/^F — /.test(a.objective) && same > 1) { M.trigger('interact'); T.step(12); break; }
        if (tg) {
          // כניסה לרכב מסוים (enterVehicle): המטרה היא הרכב
          if (tg.radius === 4) { const vid = V.nearest(tg.x, tg.z, 5); if (vid) { if (P.vehicle()) P.exit(); P.teleport(tg.x + 1.2, tg.z, 0); T.step(1); P.enter(vid); } }
          else tp(tg);
          if (lastTg && Math.hypot(lastTg.x - tg.x, lastTg.z - tg.z) > 1.5) { same = 0; lastTg = { x: tg.x, z: tg.z }; } else if (!lastTg) lastTg = { x: tg.x, z: tg.z }; // היעד הולך (דמות שמובילה) — זו לא תקיעה
          T.step(a.type === 'deliver' ? 8 : 4);
        } else {
          if (/^[EF] — /.test(a.objective)) M.trigger('interact');
          T.step(10);
        }
    }
  }
  pull();
  out.ticks = T.state().tick - step0;
  out.events = seen.length;
  out.acts = seen.filter((e) => e.type === 'mission:action').map((e) => ({ seq: e.seq, ...e.payload }));
  const ev = seen.map((e) => e.type + ':' + ((e.payload || {}).id || ''));
  out.stepEvents = seen.filter((e) => e.type === 'mission:step' && e.payload.id === id).length;
  out.premature = premature;
  out.ok = !M.active() && ev.some((e) => e === 'mission:completed:' + id);
  out.failed = seen.filter((e) => e.type === 'mission:failed').map((e) => e.payload.id + ':' + (e.payload.code || e.payload.reason));
  if (!out.ok && !out.why) out.why = M.active() ? 'לא הסתיימה: ' + JSON.stringify(M.active()) : 'אין mission:completed';
  return out;
};

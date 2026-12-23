// מרכז הרישוי — המבחן עצמו (handler של שלב 'license_exam'). שלב אחד במנוע, ובתוכו: הבוחן עולה ← התרגילים לפי הסדר ← קו הסיום ← התוצאה.
// כל תרגיל נמדד באמת לפי המקום של הרכב: פינות הגוף מול הקווים, הפגוש מול קו העצירה, המרחק מהמדרכה, הזווית לרציף. 100 פחות נקודות; 70 עובר.
// מכה חזקה — נכשל מיד. exit מנקה הכול ומחזיר לשחקן את הרכב שלו.
import { addFx, removeFx, fwd, angDiff, clamp, mat, box, cyl, textSign, sceneGroup } from '../jobs/fx.js';
import { EXAMS, START, FINISH, STRIP, RAMP, CURB, STOPLINE, DOCK, TOWBAY, CORRIDOR, STALL_OWN, STALL_LONG, BACK, COST, PASS, IDLE_CONES, X, Z, uv } from './center_plan.js';
import { createSheet, resultCard, closeCard } from './center_hud.js';

const EID = 'license_examiner', RIDER = 'license_rider', QUEUE = 'license_queue_';
const EAST = Math.PI / 2, S_ = Math.PI, WEST = Math.PI * 1.5;
const HARD = 7.5; // מ"ש של מכה (~27 קמ"ש) — התנגשות חזקה
const m1 = (v) => (Math.round(Math.max(0, v) * 10) / 10).toFixed(1);
const pick = (L, n) => L[n % L.length];
const T = {
  cone: ['קונוס. הוא לא עשה לך כלום.', 'עוד קונוס נפל. במראות!', 'הקונוסים האלה עובדים כאן שנים.', 'קונוס. לאט יותר בפעם הבאה.'],
  line: ['עלית על הקו.', 'הגלגל על הקו — קח את זה רחב יותר.', 'שים לב לגלגל האחורי.'],
  bump: ['אופס. הרגשתי את זה.', 'מכה קטנה — ונקודות יורדות.'],
  good: ['יפה. כך בדיוק.', 'נקי. ממשיכים.', 'מצוין, זה היה חלק.', 'טוב מאוד.'], ok: ['בסדר. ממשיכים הלאה.', 'עברנו את זה. הבא בתור.'], bad: ['זה דרש יותר סבלנות. ממשיכים.', 'נשום עמוק. התרגיל הבא.'],
};

export function createExam(C) {
  const { api, S: CS, lic, BY, say } = C;
  const V = () => api('vehicles'), P = () => api('player'), U = () => api('ui');
  let cur = null; // {st, s} — המבחן הפעיל (לשמירה ולבדיקות)

  // ---------- הכנה ----------
  function prepare(M, s, st, E) {
    const X0 = st.X, v = V(), p = P();
    st.fee = C.charge(s.lic);
    // הרכב של השחקן — לחניית האורחים
    const pv = p.vehicle();
    st.own = null;
    if (pv && v.get(pv)) {
      const sp = v.spec(v.get(pv).type) || {}, q = (sp.len || 4.6) > 6 ? STALL_LONG : STALL_OWN;
      st.own = { vid: pv, st: v.saveState ? v.saveState(pv) : null };
      p.exit(true);
      v.teleport(pv, { x: X(q.u), z: Z(q.v), heading: q.h });
    }
    CS.yard.cones.set(X0.list[0].cones || []);
    st.vid = E.spawnNpc(M, 'exam_' + X0.type, { x: X(START.u), z: Z(START.v), heading: START.h }, { type: X0.type, driver: 'none', color: X0.color || undefined });
    if (!st.vid) return false;
    M.vehicles.exam = st.vid;
    const sp = v.spec(X0.type) || {}; st.L = sp.len || 4.6; st.W = sp.w || 1.9; st.H = sp.h || 1.5;
    p.teleport(X(START.u - 7.4), Z(START.v), START.h);
    p.enter(st.vid);
    if (X0.siren) { try { v.setSiren(st.vid, false); } catch { /* */ } }
    dress(E, st);
    st.sheet = createSheet('בחינה: ' + X0.name, BY[s.lic].code, X0.list.map((e) => e.name));
    // אבנר עולה לרכב
    const n = C.npc();
    if (n && C.showExaminer()) { try { n.board(EID, { vid: st.vid, seat: X0.seat }); st.rides = true; } catch { st.rides = false; } }
    st.phase = 'board'; st.t = 0; st.t0 = M.t; st.lx = null;
    say(X0.intro);
    E.stepChanged(M);
    return true;
  }
  // השלט "מבחן" על הגג, וכוס המים
  function dress(E, st) {
    const g = sceneGroup(E, 'license-dress'), kids = st.kids = g, roof = st.H + (st.X.type === 'taxi' ? 0.02 : 0.02);
    const sg = kids.userData.sign = [];
    const zS = st.X.type === 'taxi' ? 0.95 : st.X.type === 'tow' ? -st.L / 2 + 1.7 : st.L / 2 - 0.5, w = st.X.type === 'taxi' ? 1.05 : 1.5, h = w * 0.36;
    const yS = st.X.type === 'taxi' ? roof - 0.03 : roof + 0.05;
    const b = box(w + 0.1, h + 0.08, 0.16, mat(0xf5b700, { m: 0.1, r: 0.6 })); b.position.set(0, yS + h / 2 + 0.05, zS); b.castShadow = false; kids.add(b);
    for (const k of [1, -1]) { const q = textSign(['מבחן'], { w, h, bg: '#ffffff', fg: '#c8202a' }); q.position.set(0, yS + h / 2 + 0.05, zS + k * 0.085); q.material.emissiveIntensity = 0.12;
      { const cv = q.material.map.image, x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#c8202a'; x.font = `900 ${Math.round(cv.height * 0.86)}px Arial, sans-serif`; x.fillText('מבחן', cv.width / 2, cv.height * 0.54); q.material.map.needsUpdate = true; }
      if (k < 0) q.rotation.y = Math.PI; kids.add(q); sg.push(q); }
    if (st.X.list.some((e) => e.cup)) {
      const cup = st.cupG = new (kids.constructor)(), rim = mat(0xeaf4fa, { m: 0.1, r: 0.25 }), wat = mat(0x4fb0e8, { m: 0, r: 0.12, e: 0x0e4a78, ei: 0.5 });
      const tray = cyl(0.62, 0.05, mat(0xb9c0c5, { m: 0.6, r: 0.35 })); cup.add(tray);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, r = cyl(0.03, 0.95, rim); r.position.set(Math.cos(a) * 0.36, 0.5, Math.sin(a) * 0.36); r.castShadow = false; cup.add(r); }
      const w2 = st.water = cyl(0.34, 1, wat); w2.castShadow = false; cup.add(w2);
      cup.scale.setScalar(0.85); cup.position.set(0, roof + 0.06, st.L / 2 - 1.9); kids.add(cup);
    }
    // הילדים זזים עם מודל הרכב
    st.fx = addFx({ frame: () => {
      const o = V().object3d(st.vid);
      if (!o || !st.kids) return;
      if (st.kids.parent !== o) o.add(st.kids);
      if (st.water) { const h2 = 0.05 + 0.85 * (st.cup / 100); st.water.scale.y = h2; st.water.position.y = 0.04 + h2 / 2; st.water.rotation.z = clamp((st.ax || 0) * 0.06, -0.3, 0.3); st.water.rotation.x = clamp((st.az || 0) * 0.06, -0.3, 0.3); st.cupG.visible = st.cupOn !== false; }
      if (CS.yard) CS.yard.cones.frame();
    } });
  }

  // ---------- ציון ----------
  function lose(M, st, E, pts, text, key) {
    if (!(pts > 0) || st.over) return;
    st.score -= pts; if (st.i < st.lost.length) st.lost[st.i] += pts;
    st.note = `−${pts} · ${text}`; st.noteT = 5;
    st.log.push([st.X.list[st.i] ? st.X.list[st.i].id : 'end', key || '', pts]);
    try { E.play('clank'); } catch { /* */ }
  }
  const tell = (st, text, gap = 0) => { if (st.sayT > 0 && gap === 0) return; say(text); st.sayT = 2.6 + gap; };

  // ---------- התרגילים: do(ex, q, st, c, dt) → {live, tone, done} ; q — מצב התרגיל, c — הרכב עכשיו ----------
  const back = (c) => ({ u: c.u - c.fx * c.hl, v: c.v - c.fz * c.hl });
  const front = (c) => ({ u: c.u + c.fx * c.hl, v: c.v + c.fz * c.hl });
  const inBox = (p, B, m = 0) => p.u >= B[0] - m && p.u <= B[2] + m && p.v >= B[1] - m && p.v <= B[3] + m;
  // הצד הימני מול המדרכה הצפונית (נוסעים מערבה)
  const curbGap = (c) => Math.min(...c.corners.map((k) => k.v)) - CURB;
  const RUN = {
    slalom(M, st, E, ex, q, c) {
      const n = ex.us.length; q.k = q.k || 0;
      if (q.pu != null && q.k < n && q.pu < ex.us[q.k] && c.u >= ex.us[q.k]) {
        const side = c.v < STRIP.v ? -1 : 1;
        if (Math.abs(c.v - STRIP.v) > 7 || q.side === side) { lose(M, st, E, COST.side, 'דילגת על צד בסלאלום', 'side'); tell(st, 'פעם מימין ופעם משמאל, לסירוגין.'); }
        q.side = side; q.k++;
      }
      if (q.k > 0 && c.u < ex.us[q.k - 1] - 2.5) { q.k--; q.side = q.k ? -q.side : 0; } // חזר אחורה לפני הקונוס — אפשר לתקן את הצד
      q.pu = c.u;
      if (c.u > 24 && c.u < 86 && c.corners.some((k) => k.v < STRIP.v0 - 0.2 || k.v > STRIP.v1 + 0.2)) lineHit(M, st, E, q);
      return { live: q.k >= n ? 'המשך ישר עד סוף הרצועה' : `קונוס ${q.k + 1} מתוך ${n}${q.side ? ` · עכשיו עבור ${q.side < 0 ? 'מימין' : 'משמאל'} לו` : ''}`, done: q.k >= n && c.u > ex.us[n - 1] + 6 };
    },
    stop(M, st, E, ex, q, c) {
      const g = front(c).v - STOPLINE.v, lane = c.u > STOPLINE.u0 - 0.5 && c.u < STOPLINE.u1 + 0.5;
      if (lane && g < -3.5 && c.fz < -0.7) { lose(M, st, E, COST.skip, 'לא עצרת בקו', 'run'); return { done: true }; }
      if (lane && c.still > 0.7 && g < 5 && Math.abs(angDiff(c.h, 0)) < 0.35) {
        const pts = g < -0.3 ? 8 : g <= 0.5 ? 0 : g <= 1 ? 2 : g <= 2 ? 5 : 8;
        if (pts) lose(M, st, E, pts, g < -0.3 ? 'עברת את הקו' : `עצרת ${m1(g)} מ׳ לפני הקו`, 'stop');
        return { done: true };
      }
      return { live: lane && g < 14 ? (g >= 0 ? `עוד ${m1(g)} מ׳ לקו` : 'עברת את הקו') : 'סע צפונה אל קו העצור', tone: g < 0 ? 'bad' : g < 0.6 ? 'good' : '' };
    },
    curb(M, st, E, ex, q, c, dt) {
      const g = curbGap(c), door = c.u + c.fx * (ex.queue ? c.hl - 1.5 : -0.4), du = Math.abs(door - ex.u), ang = Math.abs(angDiff(c.h, WEST));
      crowd(M, st, E, ex, q);
      if (q.stopped) {
        q.t += dt;
        return { live: ex.queue ? 'הנוסעים עולים — חכה רגע' : 'הנוסע עולה — חכה רגע', tone: 'good', done: boarding(st, ex, q, c) };
      }
      if (c.v < CURB + 0.3 && g < -0.15) lineHit(M, st, E, q, 'עלית על המדרכה');
      if (c.still > 0.6 && ang < 0.4 && g < 2.4 && du < 4.5) {
        if (g > ex.near) lose(M, st, E, g > ex.near + 0.6 ? 6 : 3, `רחוק מהמדרכה (${m1(g)} מ׳)`, 'curb');
        if (du > 1.2) lose(M, st, E, du > 2.4 ? 5 : 2, `לא מול ${ex.queue ? 'העמוד' : 'הנוסע'}`, 'pole');
        q.stopped = true; q.t = 0; E.stepChanged(M);
      }
      return { live: du < 14 ? `מדרכה ${m1(g)} מ׳ · ${ex.queue ? 'עמוד' : 'נוסע'} ${m1(du)} מ׳` : 'סע מערבה לאורך המדרכה', tone: g < ex.near && du < 1.2 ? 'good' : '' };
    },
    parallel(M, st, E, ex, q, c) {
      const g = curbGap(c), us = c.corners.map((k) => k.u), a = Math.min(...us), b = Math.max(...us), ang = Math.abs(angDiff(c.h, WEST)), inn = a > ex.u0 - 0.25 && b < ex.u1 + 0.25;
      if (g < -0.15 && b > 26 && a < 89) lineHit(M, st, E, q, 'עלית על המדרכה');
      if (c.still > 1 && inn && g < 1.9 && ang < 0.24) {
        if (g > ex.near) lose(M, st, E, g > ex.near + 0.55 ? 6 : 3, `רחוק מהמדרכה (${m1(g)} מ׳)`, 'curb');
        if (ang > 0.075) lose(M, st, E, ang > 0.14 ? 5 : 3, 'לא מקביל למדרכה', 'angle');
        return { done: true };
      }
      return { live: inn && g < 3 ? `בפנים · מדרכה ${m1(g)} מ׳ · ${Math.round(ang * 57.3)}°` : 'המקום הפנוי בין שתי המכוניות', tone: inn && g < ex.near && ang < 0.075 ? 'good' : '' };
    },
    hill(M, st, E, ex, q, c, dt) {
      const on = Math.abs(c.u - RAMP.u) < RAMP.w, top = c.v > 35.4 && c.v < 41;
      if (!q.held) {
        if (on && top && c.still > 0.8) { q.held = 1; q.at = c.v; q.w = 0; E.play('ding'); tell(st, 'יפה. עכשיו — סע, ובלי להתגלגל.', 0.1); }
        else if (on && c.v > 45) { lose(M, st, E, COST.skip, 'לא עצרת למעלה', 'skip'); q.held = 2; }
        return { live: !on ? 'עלה על הרמפה, דרומה' : top ? 'עצור כאן' : c.v < 35.4 ? 'לאט, עד התיבה הלבנה' : 'המשך', tone: top ? 'good' : '' };
      }
      if (!q.rolled && c.v < q.at - 0.5) { q.rolled = true; lose(M, st, E, COST.roll, 'התגלגלת לאחור', 'roll'); }
      void dt;
      return { live: 'רד מהרמפה בנחת', done: c.v > 53 };
    },
    turn(M, st, E, ex, q, c) {
      const { a, b } = CORRIDOR, inn = (k) => inBox(k, [a[0], a[1] - 60, a[2], a[3]], 0.05) || inBox(k, [b[0], b[1], b[2] + 60, b[3]], 0.05);
      if (!q.in) { if (inBox(c, a, 0) && c.v > a[1] + 1 && c.fz > 0.6) q.in = true; else return { live: 'היכנס למסדרון מצפון, דרומה' }; }
      if (c.corners.some((k) => k.v > a[1] && k.u < b[2] && !inn(k))) lineHit(M, st, E, q);
      return { live: c.u < 54 ? 'קח את הפינה רחב — שמאלה' : 'ישר החוצה, מזרחה', done: c.u > b[2] - 1.5 && c.fx > 0.5 };
    },
    dock(M, st, E, ex, q, c) {
      const r = back(c), g = DOCK.u - 0.18 - r.u, bay = DOCK.bays[ex.bay], lat = Math.abs(r.v - bay), ang = Math.abs(angDiff(c.h, WEST));
      if (c.still > 0.7 && g < 2.6 && lat < 1.5 && ang < 0.3) {
        if (g > ex.near) lose(M, st, E, g > 1.7 ? 6 : 3, `נשארו ${m1(g)} מ׳ לרציף`, 'gap');
        if (lat > 0.6) lose(M, st, E, 3, 'לא במרכז המפרץ', 'lat'); if (ang > 0.08) lose(M, st, E, 3, 'לא ישר מול הרציף', 'angle');
        return { done: true };
      }
      return { live: ang < 0.7 && g < 16 && lat < 5 ? `רציף ${m1(g)} מ׳ · סטייה ${m1(lat)} מ׳ · ${Math.round(ang * 57.3)}°` : `הפנה את הגב למפרץ ${ex.bay + 1}`, tone: g < ex.near && lat < 0.6 ? 'good' : '' };
    },
    hook(M, st, E, ex, q, c, dt) {
      const o = V().get(st.car); if (!o) return { done: true };
      const k = uv(o.x, o.z), f = fwd(o.heading), hl = (V().spec(o.type) || {}).len / 2 || 2.4, nose = { u: k.u + f.x * hl, v: k.v + f.z * hl }, r = back(c), dx = r.u - nose.u, dz = r.v - nose.v;
      const g = dx * f.x + dz * f.z, lat = Math.abs(-dx * f.z + dz * f.x), ang = Math.abs(angDiff(c.h, o.heading));
      if (q.on) {
        q.on += dt;
        if (q.on > 1.5) { st.towed = !!V().attachTow(st.vid, st.car); E.play('clank'); return { done: true }; }
        return { live: 'מושכים אותו בכבל אל המשטח…', tone: 'good' };
      }
      q.ready = g < 2.4 && g > -0.6 && lat < 1.1 && ang < 0.35 && c.kmh < 2;
      if (q.ready && q.go) {
        if (lat > 0.45) lose(M, st, E, 3, `סטייה של ${m1(lat)} מ׳ מהרכב`, 'lat'); if (ang > 0.14) lose(M, st, E, 3, 'הגרר עקום מול הרכב', 'angle'); if (g > 1.6) lose(M, st, E, 2, 'רחוק מדי — הכבל נמתח', 'gap');
        q.on = 0.01; E.stepChanged(M); return { live: 'מחברים את הכבל…' };
      }
      q.go = false;
      if (q.rd !== q.ready) { q.rd = q.ready; E.stepChanged(M); }
      return { live: q.ready ? 'F — להעלות על המשטח' : g < 18 && ang < 1 ? `רווח ${m1(g)} מ׳ · סטייה ${m1(lat)} מ׳ · ${Math.round(ang * 57.3)}°` : 'הגב של הגרר — אל חזית הרכב הכחול', tone: q.ready ? 'good' : '' };
    },
    drop(M, st, E, ex, q, c, dt) {
      const o = V().get(st.car); if (!o) return { done: true };
      const k = uv(o.x, o.z), f = fwd(o.heading), B = [TOWBAY.u0, TOWBAY.v0, TOWBAY.u1, TOWBAY.v1], cr = corners(k.u, k.v, f.x, f.z, 2.3, 0.85), out = cr.filter((p) => !inBox(p, B, 0.15)).length;
      if (q.on) { q.on += dt; if (q.on > 1.1) { try { V().detachTow(st.vid); } catch { /* */ } st.towed = false; E.play('clank'); return { done: true }; } return { live: 'מורידים את הרכב…', tone: 'good' }; }
      q.ready = inBox(k, B, 0) && c.kmh < 2;
      if (q.ready && q.go) { if (out) lose(M, st, E, out * 3, 'הרכב לא כולו במפרץ', 'bay'); if (Math.abs(angDiff(o.heading, EAST)) > 0.26) lose(M, st, E, 3, 'הרכב עקום במפרץ', 'angle'); q.on = 0.01; E.stepChanged(M); }
      q.go = false;
      if (q.rd !== q.ready) { q.rd = q.ready; E.stepChanged(M); }
      return { live: q.ready ? `F — להוריד את הרכב${out ? ' (עוד לא כולו בפנים)' : ''}` : k.u < B[0] ? `עוד ${m1(B[0] + 2.3 - k.u)} מ׳ קדימה` : k.u > B[2] ? 'עברת — קצת אחורה' : 'עצור כאן', tone: q.ready && !out ? 'good' : '' };
    },
    gates(M, st, E, ex, q, c) {
      q.k = q.k || 0; const g = ex.gates[q.k];
      if (g && Math.hypot(c.u - g[0], c.v - g[1]) < 4.4) { q.k++; E.play('ding'); E.stepChanged(M); }
      return { live: `שער ${Math.min(q.k + 1, ex.gates.length)} מתוך ${ex.gates.length} · ${Math.ceil(Math.max(0, ex.par - st.et))} שנ׳`, tone: st.et > ex.par ? 'bad' : '', done: q.k >= ex.gates.length };
    },
    brake(M, st, E, ex, q, c) {
      const f = front(c).u;
      if (!q.go2) {
        if (q.pf != null && q.pf > ex.line && f <= ex.line && c.fx < -0.7) { q.go2 = true; q.kmh = c.kmh; if (c.kmh < ex.kmh) { lose(M, st, E, 6, `רק ${Math.round(c.kmh)} קמ״ש בקו`, 'slow'); } tell(st, 'עכשיו! בלום!', 0.1); }
        q.pf = f;
        return { live: `${Math.round(c.kmh)} קמ״ש — צריך ${ex.kmh} בקו האדום`, tone: c.kmh >= ex.kmh ? 'good' : '' };
      }
      if (!q.past && f < ex.end) { q.past = true; lose(M, st, E, COST.bump, 'עברת את תיבת הבלימה', 'long'); }
      return { live: c.kmh > 1 ? 'בלום!' : `עצרת אחרי ${m1(ex.line - f)} מ׳`, tone: c.kmh > 1 ? 'bad' : 'good', done: c.still > 0.5 };
    },
  };
  function lineHit(M, st, E, q, text) {
    if (q.lineT > 0) { q.lineT = Math.max(q.lineT, 0.8); return; }
    q.lineT = 2.5; lose(M, st, E, COST.line, text || 'עלית על הקו', 'line'); tell(st, text ? 'המדרכה היא של הולכי הרגל.' : pick(T.line, st.nLine = (st.nLine || 0) + 1));
  }
  const corners = (u, v, fx, fz, hl, hw) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => ({ u: u + fx * hl * a - fz * hw * b, v: v + fz * hl * a + fx * hw * b }));

  // ---------- הנוסעים בתחנה ----------
  const LOOKS = [
    { name: 'נוסע', height: 1.76, age: 27, build: { width: 0.96 }, skin: '#d6a582', hair: { style: 'short', color: '#2e241d' }, beard: { style: 'short', color: '#2e241d' }, outfit: { top: 'shirt', shirt: '#f4f4f2', main: '#f4f4f2', trousers: '#1b1c20', shoes: '#111214' }, accessories: ['kippah', 'watch'] },
    { name: 'סבא', height: 1.7, age: 71, build: { width: 1.02, belly: 0.35 }, skin: '#c99673', hair: { style: 'receding', color: '#c4c1bb' }, beard: { style: 'full', color: '#d8d5cf' }, outfit: { top: 'suit', shirt: '#f6f4ee', main: '#1d1e24', trousers: '#1d1e24', shoes: '#141012' }, accessories: ['kippah'] },
  ];
  function crowd(M, st, E, ex, q) {
    if (q.crowd) return; q.crowd = true;
    const n = C.npc(); if (!n) return;
    if (ex.passenger) { if (n.spawn(RIDER, { x: X(ex.u + 0.4), z: Z(17.6), heading: S_, look: LOOKS[0] })) { st.rider = 'wait'; n.wave(RIDER, true); } }
    else for (let i = 0; i < (ex.queue || 0); i++) if (n.spawn(QUEUE + i, { x: X(ex.u + 1.3 + i * 0.9), z: Z(17.7), heading: S_, look: LOOKS[i % 2] })) (st.queue || (st.queue = [])).push(QUEUE + i);
  }
  function boarding(st, ex, q, c) {
    const n = C.npc();
    if (ex.passenger) {
      if (!n || !st.rider) return q.t > 1.5;
      if (st.rider === 'wait') { n.wave(RIDER, false); st.rider = n.board(RIDER, { vid: st.vid, seat: ['rearR', 'rearL', 'rearM'] }) ? 'board' : 'none'; }
      const r = n.riding(RIDER);
      if (r && r.phase === 'in') { st.rider = 'in'; return true; }
      if (q.t > 11 || !r) { if (!r) { n.despawn(RIDER); st.rider = null; } return true; }
      return false;
    }
    if (!n || !st.queue || !st.queue.length) return q.t > 1.5;
    const door = { x: X(c.u + c.fx * (c.hl - 1.5)), z: Z(CURB + 0.1) };
    st.queue.forEach((id, i) => { if (q.t > i * 1.1 && !(q.w || (q.w = {}))[id]) { q.w[id] = 1; n.walkTo(id, door.x, door.z, 1.3); } });
    st.queue = st.queue.filter((id) => { const g = n.get(id); if (!g) return false; if (q.w && q.w[id] && Math.hypot(g.x - door.x, g.z - door.z) < 0.35) { n.despawn(id); return false; } return true; });
    if (q.t > 9) { for (const id of st.queue) n.despawn(id); st.queue = []; }
    return !st.queue.length;
  }

  // ---------- רכבי עזר לתרגיל ----------
  function props(M, st, E, ex) {
    const v = V();
    for (const id of st.extra) if (id !== st.car) v.despawn(id);
    st.extra = st.extra.filter((id) => id === st.car);
    if (ex.type === 'parallel') for (const [t, u, c] of [['sedan', ex.u0 - 2.55, '#e9ebec'], ['hatch', ex.u1 + 2.3, '#c8312b']]) { const id = E.spawnNpc(M, 'parked', { x: X(u), z: Z(CURB + 1.15), heading: WEST }, { type: t, driver: 'none', color: c }); if (id) st.extra.push(id); }
    if (ex.type === 'hook') { const q = ex.car; st.car = E.spawnNpc(M, 'stuck', { x: X(q.u), z: Z(q.v), heading: q.h }, { type: q.type, driver: 'none', color: q.color }); if (st.car) st.extra.push(st.car); }
  }
  function begin(M, st, E, i) {
    st.i = i; st.q = { lineT: 0 }; st.et = 0;
    const ex = st.X.list[i];
    if (!ex && !st.X.finish) { CS.yard.cones.set([]); verdict(M, st, E); return; }
    if (!ex) { st.phase = 'finish'; CS.yard.cones.set([]); say('זה הכול. חזור לקו הסיום הירוק ועצור.'); E.stepChanged(M); return; }
    if (i > 0 || !ex.cones) CS.yard.cones.set(ex.cones || []);
    props(M, st, E, ex);
    st.cupOn = !!ex.cup; st.cup0 = st.cup;
    st.phase = ex.from ? 'go' : 'do'; st.sayT = 0; st.hits = 0;
    say(ex.say); st.sayT = 3;
    E.stepChanged(M);
  }
  // הבוחן יורד, מסכם, ואז התוצאה
  function verdict(M, st, E) {
    const n = C.npc();
    st.phase = 'verdict'; st.t = 0; say('עצור כאן. רגע, אני מסכם…');
    if (n) { try { if (st.rides) n.alight(EID, { stay: true, despawn: false }); if (st.rider === 'in') n.alight(RIDER, { despawn: true }); st.rider = null; } catch { /* */ } }
    E.stepChanged(M);
  }
  function endExercise(M, st, E) {
    const ex = st.X.list[st.i];
    if (ex.cup) { const l = st.cup0 - st.cup, p = l > 50 ? 12 : l > 30 ? 7 : l > 14 ? 3 : 0; if (p) lose(M, st, E, p, `נשפכו ${Math.round(l)}% מהמים`, 'cup'); }
    const late = clamp(Math.floor((st.et - ex.par) / 5 + 0.99) * COST.late, 0, COST.lateMax);
    if (late > 0) lose(M, st, E, late, 'לאט מדי', 'time');
    const l = st.lost[st.i];
    E.play('ding'); st.sayT = 0; say(pick(l === 0 ? T.good : l < 9 ? T.ok : T.bad, st.i));
    st.phase = 'pause'; st.t = 0; E.stepChanged(M);
  }

  // ---------- הרכב עכשיו ----------
  function sense(st, dt) {
    const v = V().get(st.vid); if (!v) return null;
    const f = fwd(v.heading), p = uv(v.x, v.z), c = st.c || (st.c = { still: 0, sp: 0 });
    c.u = p.u; c.v = p.v; c.h = v.heading; c.fx = f.x; c.fz = f.z; c.hl = st.L / 2; c.hw = st.W / 2; c.x = v.x; c.z = v.z;
    let sp = c.sp;
    if (st.lx != null && dt > 0) { sp = ((v.x - st.lx) * f.x + (v.z - st.lz) * f.z) / dt; const jump = Math.abs(sp) > 60; if (jump) sp = 0;
      const k = Math.min(1, dt / 0.16), al = jump ? 0 : clamp((sp - c.sp) / dt, -15, 15), at = jump ? 0 : clamp((sp * angDiff(v.heading, st.lh)) / dt, -15, 15); st.az = (st.az || 0) + (al - (st.az || 0)) * k; st.ax = (st.ax || 0) + (at - (st.ax || 0)) * k; }
    st.lx = v.x; st.lz = v.z; st.lh = v.heading; c.sp = sp; c.kmh = Math.abs(sp) * 3.6;
    c.still = c.kmh < 1 ? c.still + dt : 0;
    c.corners = corners(c.u, c.v, f.x, f.z, c.hl - 0.1, c.hw - 0.05);
    return c;
  }
  const carBox = { x: 0, z: 0, heading: 0, v: 0, hl: 2.3, hw: 0.95 }, towBox = { ...carBox }, cars = [];

  function finishExam(M, s, st, E, why) {
    st.over = true;
    const score = clamp(Math.round(st.score), 0, 100), pass = !why && score >= PASS;
    lic.tried(s.lic, why ? 0 : score);
    const next = C.fee(s.lic);
    resultCard({ pass, score: why === 'crash' ? '—' : why ? '—' : score, title: 'תוצאת הבחינה · ' + st.X.name, code: BY[s.lic].code, rows: st.X.list.map((e, i) => [e.name, why && i >= st.i ? '—' : st.lost[i] ? '−' + st.lost[i] : '✓']),
      foot: pass ? 'הרישיון שלך. נסיעה טובה!' : why === 'crash' ? `התנגשות חזקה — נכשלים מיד. הניסיון הבא: ₪${next}` : why ? `הבחינה הופסקה. הניסיון הבא: ₪${next}` : `צריך ${PASS}. הניסיון הבא בחצי מחיר: ₪${next}`, ms: 7000 });
    say(pass ? pick(['ברכות! הרישיון שלך.', 'עברת. ואני לא מחלק מחמאות סתם.'], score) : why === 'crash' ? 'עצור. התנגשות חזקה — נכשלת. לא נורא, מנסים שוב.' : 'הפעם זה לא הספיק. נשימה, ועוד ניסיון.', 5000);
    st.passed = pass;
    if (pass) lic.grant(s.lic, 'exam');
    return pass;
  }

  const handler = {
    career: 'license', // steps.js · requirement: הדרישה היא מה ש-st.req אומר
    enter(M, s, st, E) {
      st.req = null; st.X = EXAMS[s.exam]; st.score = 100; st.lost = st.X.list.map(() => 0); st.i = 0; st.q = {}; st.log = []; st.extra = []; st.cup = 100; st.cupOn = false; st.sayT = 0; st.note = ''; st.phase = 'load'; st.t = 0; st.et = 0;
      cur = { M, s, st }; CS.exam = cur;
      closeCard();
      if (CS.yard) { const u = U(); try { u.fade(true, 200); } catch { /* */ } prepare(M, s, st, E); try { u.fade(false, 600); } catch { /* */ } } else C.load();
    },
    tick(M, s, st, E, dt) {
      st.t += dt; if (st.sayT > 0) st.sayT -= dt; if (st.noteT > 0 && (st.noteT -= dt) <= 0) st.note = '';
      if (st.phase === 'load') { if (CS.yard) { if (!prepare(M, s, st, E)) return { fail: 'exam' }; } else { C.load(); if (st.t > 25) return { fail: 'exam' }; } return null; }
      const c = sense(st, dt);
      if (!c) { st.gone = true; return { fail: 'left' }; }
      // הקונוסים
      cars.length = 0; carBox.x = c.x; carBox.z = c.z; carBox.heading = c.h; carBox.v = c.sp; carBox.hl = c.hl - 0.05; carBox.hw = c.hw - 0.03; cars.push(carBox);
      if (st.towed) { const o = V().get(st.car); if (o) { towBox.x = o.x; towBox.z = o.z; towBox.heading = o.heading; towBox.v = c.sp; cars.push(towBox); } }
      const fell = CS.yard ? CS.yard.cones.step(dt, cars, null) : 0;
      if (fell && !st.over) { lose(M, st, E, fell * COST.cone, fell > 1 ? `${fell} קונוסים` : 'קונוס', 'cone'); tell(st, pick(T.cone, st.nCone = (st.nCone || 0) + 1)); }
      if (st.crash && !st.over) { finishExam(M, s, st, E, 'crash'); return { fail: 'crash' }; }
      // יצא מהרכב
      const inside = P().vehicle() === st.vid;
      if (!inside && !st.over) { st.out = (st.out || 0) + dt; if (st.out > 25) { finishExam(M, s, st, E, 'left'); return { fail: 'left' }; } if (!!st.wasOut !== true) { st.wasOut = true; say('לאן? הבחינה באמצע. חזור לרכב.'); E.stepChanged(M); } } else if (st.wasOut) { st.wasOut = false; st.out = 0; E.stepChanged(M); }
      const n = C.npc();
      let out = null;
      if (st.phase === 'board') {
        const r = n && st.rides ? n.riding(EID) : null, inn = r && r.phase === 'in';
        if (st.rides && !r && st.t > 0.6 && !st.again) { st.again = true; try { n.board(EID, { vid: st.vid, seat: st.X.seat, instant: true }); } catch { /* */ } }
        if ((inn && st.t > 2.2) || (!st.rides && st.t > 2.5) || st.t > 11) { if (st.rides && !inn && n) { try { n.unride(EID); n.board(EID, { vid: st.vid, seat: st.X.seat, instant: true }); } catch { /* */ } } begin(M, st, E, 0); }
      } else if (st.phase === 'go') {
        const f = st.X.list[st.i].from;
        if (Math.hypot(c.u - f.u, c.v - f.v) < f.r) { st.phase = 'do'; st.et = 0; E.play('whoosh'); E.stepChanged(M); }
      } else if (st.phase === 'do') {
        const ex = st.X.list[st.i], q = st.q; st.et += dt; if (q.lineT > 0) q.lineT -= dt;
        out = RUN[ex.type](M, st, E, ex, q, c, dt) || {};
        if (out.done) endExercise(M, st, E);
        else if (st.et > ex.par * 3 + 40) { lose(M, st, E, COST.skip, 'נמשיך הלאה', 'giveup'); if (ex.type === 'hook' && st.car) st.towed = !!V().attachTow(st.vid, st.car); endExercise(M, st, E); }
      } else if (st.phase === 'pause') { if (st.t > 1.3) { begin(M, st, E, st.i + 1); } }
      else if (st.phase === 'finish') { if (Math.hypot(c.u - FINISH.u, c.v - FINISH.v) < FINISH.r && c.still > 0.4) verdict(M, st, E); }
      else if (st.phase === 'verdict' && st.t > 3) { return finishExam(M, s, st, E) ? 'done' : { fail: 'exam' }; }
      // המים והנוחות
      const ex = st.X.list[st.i];
      if (st.phase === 'do' || st.phase === 'go') {
        const a = Math.hypot(st.ax || 0, st.az || 0);
        if (ex && ex.cup && a > 3.4 && c.kmh > 3) st.cup = Math.max(0, st.cup - (a - 3.4) * 7 * dt);
        if (ex && ex.comfort && st.rider === 'in' && Math.abs(st.az || 0) > 5.6) { if (!(st.comT > 0)) { st.comT = 5; lose(M, st, E, COST.comfort, 'הנוסע נזרק קדימה', 'comfort'); U().subtitle('הנוסע', 'אוי! לאט, בבקשה.', 2200); } }
      }
      if (st.comT > 0) st.comT -= dt;
      if (st.sheet && (st.ui = (st.ui || 0) + dt) > 0.1) {
        st.ui = 0;
        st.sheet.set({ score: st.score, i: st.phase === 'finish' || st.phase === 'verdict' ? st.lost.length : st.i, lost: st.lost, live: out && out.live ? out.live : st.phase === 'go' ? 'סע אל נקודת ההתחלה של התרגיל' : st.phase === 'board' ? 'הבוחן עולה לרכב' : st.phase === 'finish' ? 'קו הסיום הירוק — ועצור' : st.phase === 'verdict' ? 'הבוחן מסכם…' : '', tone: out && out.tone, cup: st.cupOn ? st.cup : null, tilt: st.ax, note: st.note });
      }
      return null;
    },
    target(M, s, st) {
      if (!st.vid) return null;
      const g = (o, label, r) => ({ x: X(o.u), z: Z(o.v), radius: r || 4, label });
      if (st.wasOut) { const v = V().get(st.vid); return v ? { x: v.x, z: v.z, radius: 4, label: 'רכב המבחן' } : null; }
      const ex = st.X.list[st.i];
      if (st.phase === 'go' && ex) return g(ex.from, ex.name, ex.from.r);
      if (st.phase === 'finish') return g(FINISH, 'קו הסיום', FINISH.r);
      if (st.phase !== 'do' || !ex) return null;
      switch (ex.type) {
        case 'slalom': { const k = st.q.k || 0; return k >= ex.us.length ? g({ u: 86, v: STRIP.v }, 'סוף הרצועה') : null; }
        case 'stop': return g({ u: 92.5, v: STOPLINE.v + st.L / 2 }, 'קו העצור', 2);
        case 'curb': return st.q.stopped ? null : g({ u: ex.u + (ex.queue ? st.L / 2 - 1.5 : 0), v: CURB + 1.6 }, ex.name, 2);
        case 'parallel': return g({ u: (ex.u0 + ex.u1) / 2, v: CURB + 1.4 }, ex.name, 2);
        case 'hill': return g({ u: RAMP.u, v: st.q.held ? 54 : 38 }, ex.name, 2);
        case 'turn': return g(st.q.in ? { u: 69, v: 50 } : { u: 48, v: 35 }, ex.name, 3);
        case 'dock': return g({ u: DOCK.u - st.L / 2 - 0.3, v: DOCK.bays[ex.bay] }, ex.name, 2);
        case 'drop': return g({ u: (TOWBAY.u0 + TOWBAY.u1) / 2, v: 50 }, ex.name, 3);
        case 'gates': { const q = ex.gates[st.q.k || 0]; return q ? g({ u: q[0], v: q[1] }, `שער ${(st.q.k || 0) + 1}`, 4) : null; }
        case 'brake': return st.q.go2 ? null : g({ u: ex.line, v: 24.6 }, 'קו הבלימה', 4);
        case 'hook': return null;
        default: return null;
      }
    },
    objective(M, s, st) {
      if (st.wasOut) return 'חזור לרכב המבחן (E)';
      const ex = st.X.list[st.i], n = `תרגיל ${st.i + 1} מתוך ${st.X.list.length}`;
      switch (st.phase) {
        case 'load': return 'המגרש נפתח…';
        case 'board': return 'הבוחן עולה לרכב — חכה רגע';
        case 'go': return `${n} · ${ex.name} — סע אל הסימון`;
        case 'do': return (ex.type === 'hook' || ex.type === 'drop') && st.q.ready && !st.q.on ? `F — ${ex.type === 'hook' ? 'לחבר כבל ולהעלות את הרכב על המשטח' : 'להוריד את הרכב במפרץ'}` : `${n} · ${ex.text}`;
        case 'pause': return 'יפה, ממשיכים…';
        case 'finish': return 'חזור לקו הסיום הירוק ועצור';
        case 'verdict': return 'הבוחן מסכם את הציון…';
        default: return s.objective;
      }
    },
    timeLeft(M, s, st) { const ex = st.X.list[st.i]; return st.phase === 'do' && ex ? Math.max(0, ex.par - st.et) : null; },
    wantsInteract: (M, s, st) => st.phase === 'do' && !!st.q.ready && !st.q.on,
    interact(M, s, st) { if (st.phase !== 'do' || !st.q.ready || st.q.on) return false; st.q.go = true; return true; },
    event(M, s, st, E, type, e) {
      if (type !== 'vehicle:collision' || !st.vid || !e || st.over || st.phase === 'load' || M.t - (st.t0 || 0) < 1) return;
      if (e.vid !== st.vid && !(st.towed && e.vid === st.car)) return;
      if (e.otherVid && (e.otherVid === st.car || e.otherVid === st.vid) && (st.towed || e.impulse < 5)) { if (st.towed) return; }
      if (e.impulse >= HARD) { st.crash = true; return; }
      if (M.t < (st.bumpT || 0)) return;
      st.bumpT = M.t + 1.5; lose(M, st, E, COST.bump, 'מכה', 'bump'); tell(st, pick(T.bump, st.nBump = (st.nBump || 0) + 1));
    },
    exit(M, s, st, E) {
      const v = V(), p = P(), n = C.npc();
      if (st.fx) { removeFx(st.fx); st.fx = null; }
      if (st.kids) { st.kids.removeFromParent(); st.kids.userData.dispose(); st.kids = null; }
      if (st.sheet) { st.sheet.remove(); st.sheet = null; }
      if (n) { for (const id of [RIDER, ...(st.queue || [])]) if (n.get(id)) n.despawn(id); }
      if (st.vid && !st.over && !st.gone && v.get(st.vid)) lic.tried(s.lic, 0); // הופסק באמצע: הניסיון נספר (הבא בחצי מחיר)
      if (st.towed) { try { v.detachTow(st.vid); } catch { /* */ } }
      for (const id of st.extra || []) v.despawn(id);
      st.extra = [];
      if (st.vid) {
        const alive = !!v.get(st.vid), own = st.own;
        if (alive) {
          const u = U(), q = p.position(), here = p.vehicle() === st.vid || (q && Math.hypot(uv(q.x, q.z).u - 50, uv(q.x, q.z).v - 40) < 160);
          if (p.vehicle() === st.vid) p.exit(true);
          v.despawn(st.vid);
          if (here && !p.vehicle()) {
            try { u.fade(true, 200); } catch { /* */ }
            let id = own && v.get(own.vid) ? own.vid : null;
            if (own && !id && own.st) id = v.spawn(own.st.type, { x: X(BACK.u), z: Z(BACK.v), heading: BACK.h }, { driver: 'none', color: own.st.color, livery: own.st.livery, plate: own.st.plate });
            if (id) { const L = (v.spec(v.get(id).type) || {}).len || 4.6; v.teleport(id, { x: X(BACK.u), z: Z(BACK.v + (L > 8 ? 3 : 0)), heading: BACK.h }); p.teleport(X(BACK.u - 7.4), Z(BACK.v + 9), BACK.h); p.enter(id); } else p.teleport(X(21.6), Z(17.6), EAST);
            try { u.fade(false, 700); } catch { /* */ }
          }
        } else if (own && v.get(own.vid) && p.vehicle() !== own.vid) v.despawn(own.vid); // נטענה שמירה אחרת — הרכב החנוי שייך למשחק הקודם
      }
      delete M.vehicles.exam;
      st.vid = null; cur = null; CS.exam = null;
      C.resetExaminer();
      if (CS.yard) { CS.yard.cones.set(IDLE_CONES); CS.yard.cones.frame(); }
    },
    debug: (st) => ({ phase: st.phase, i: st.i, score: st.score, lost: st.lost, log: st.log }),
  };
  return {
    handler,
    // נשמר באמצע מבחן: הרכב של השחקן והאגרה (center.js · restore)
    saving: () => (cur && cur.st.vid && !cur.st.over ? { type: cur.st.X.type, own: cur.st.own ? cur.st.own.st : null, fee: cur.st.fee || 0 } : null),
    debug: () => (cur ? { ...handler.debug(cur.st), et: Math.round(cur.st.et * 10) / 10, vid: cur.st.vid, car: cur.st.car || null, own: cur.st.own ? cur.st.own.vid : null, q: { ...cur.st.q, w: undefined }, cup: Math.round(cur.st.cup), towed: !!cur.st.towed, c: cur.st.c ? { u: cur.st.c.u, v: cur.st.c.v, h: cur.st.c.h, sp: cur.st.c.sp } : null, rides: !!cur.st.rides, rider: cur.st.rider || null } : null),
  };
}

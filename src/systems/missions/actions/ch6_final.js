// במות: m30 המירוץ הגדול, הדלקת המגדלור והסיום. החתימה — stage.js; הערכה — ch56_kit.js.
//   m30.race  — מעל ה-handler של race: סצנת זינוק, קו חלק משלנו, יריבים עם אופי, צופים שמתחלפים לאורך הדרך, שערי נורות, קו סיום עם סרט
//   m30.cliff — על הצוק (scene): גדעון מודה, אלון, ראש העיר, שבתאי
//   m30.light — בתוך המגדלור (scene): הידית, ההדלקה, האור שעובר על העיר (ch6_finale.js), והכתוביות (ch56_credits.js)
import { dist as D, rel, rand, headingOf, clamp, ease } from './ch56_kit.js';
import { lighthouseRoom, TOWER } from './ch56_lighthouse.js';
import { playCredits } from './ch56_credits.js';
import { createFireworks } from './ch56_fireworks.js';
import { finale } from './ch6_finale.js';
import { createLine, createRacer } from './ch6_racers.js';
import { batch, drop, gantry, checker, arches, chevrons, makeRibbon } from './ch6_set.js';

// true — m30 מריצה את כתוביות הסיום בעצמה. false — מסתיימת ברגע המגדלור ומעבירה הלאה (g5 "פתיחת המטה" קוראת ל-playCredits)
export const CREDITS_AT_M30 = true;

let losses = 0; // הפסדים ברצף בישיבה הזאת: אחרי כל אחד גדעון נרגע קצת

// לילה: השעון רץ דקה בשנייה, ושחקן איטי מגיע לבוקר. המירוץ, הצוק וההדלקה — תמיד בחושך. room — שעות שצריכות להישאר עד השחר
function keepNight(E, room = 0) {
  if (!E.isPhase('night')) { E.setTimeOfDay('night'); return; }
  const h = E.tod();
  if (room && h < 12 && h > 5 - room) E.api('core').setTime(21.5);
}

// מכוניות נמוכות (ספורט, טריז): vehicles.seat() מושיב את כולם 10 ס"מ מעל תחתית הרכב, והראש יוצא דרך הגג. עד שזה יתוקן שם —
// בזמן המירוץ המושב יורד לפי גובה הרכב (העטיפה מוחזרת בסוף השלב; נקודת העיניים לא משתנה). גובה דמות יושבת: 1.40 מ'
function lowSeats(k) {
  const V = k.V, oSeat = V.seat, oSeats = V.seats;
  if (typeof oSeat !== 'function') return;
  const fit = (id, q) => { const v = q && V.get(id), sp = v && V.spec(v.type), h = sp && sp.kind === 'car' && !sp.form ? sp.h : 9; return h < 1.6 && Number.isFinite(q.y) ? { ...q, y: Math.min(q.y, h - 1.4) } : q; };
  const nSeat = function (id, which) { return fit(id, oSeat.call(V, id, which)); };
  const nSeats = function (id) { const l = oSeats.call(V, id); return Array.isArray(l) ? l.map((q) => fit(id, q)) : l; };
  V.seat = nSeat; if (typeof oSeats === 'function') V.seats = nSeats;
  k.onDispose(() => { if (V.seat === nSeat) V.seat = oSeat; if (V.seats === nSeats) V.seats = oSeats; });
}

// ---------- המירוץ ----------
function raceStage(k) {
  const { E, st, s, M, V, P, N } = k;
  const quick = !!M.retryPose;
  const S = { mode: 'gather', ps: 0, lat: 0, hint: 0, pieces: [], zones: [], said: new Set(), cheerT: 0, wet: 0, fin: 0, clr: 0 };
  let line = null, startS = 0, finS = 0, crowd = null, ribbon = null, lead = null;
  const pose = (d, r = 0) => line.at(d, r);

  // הקו: מסלול הסיפור, עם תיקון אחד (דרך המגדלור: שני צמתים באותה נקודה לא מחוברים בנתונים, והניווט עוקף בסמטאות)
  function setCourse() {
    const net = E.env().net;
    let p = st.course.path || [];
    const at = (x, z) => p.findIndex((q) => Math.hypot(q[0] - x, q[1] - z) < 6), a = at(329.3, 1859.6), b = at(284.5, 1907.8);
    if (a >= 0 && b > a) p = p.slice(0, a + 1).concat([[319, 1865], [309, 1872.3], [300, 1880.4], [294.6, 1887.5], [289, 1897]], p.slice(b));
    if (p.length < 3) return false;
    line = createLine(p, (x, z) => { const q = net.nearest(x, z, { maxDist: 14 }); return ((net.classes[q && q.cls] || {}).width || 12) / 2; });
    if (line.total < 1500) return false;
    startS = 14; finS = line.total - 34;
    const g = pose(startS);
    st.start = { x: g.x, z: g.z, heading: g.h };
    st.full = line.pts.map((q) => [q.x, q.z]); st.lens = line.lens;
    st.cps = []; st.cpS = [];
    // נקודות ביקורת כל ~185 מ', לא באמצע פנייה; האחרונה אחרי קו הסיום, כך שהניצחון נספר על הסרט
    for (let d = startS + 150; d < finS - 90; d += 185) {
      let c = d;
      for (let o = 0; o <= 40; o += 8) { if (line.curve(d + o) < 0.012) { c = d + o; break; } if (line.curve(d - o) < 0.012) { c = d - o; break; } }
      const q = pose(c); st.cps.push({ x: q.x, z: q.z, heading: q.h }); st.cpS.push(c);
    }
    const f = pose(finS + 14); st.cps.push({ x: f.x, z: f.z, heading: f.h, label: 'קו הסיום' }); st.cpS.push(finS + 14);
    st.cpR = 14; st.pi = 1;
    st.saidLead = st.saidBehind = st.saidBridge = true; // השורות מחולקות כאן לאורך הדרך (talkAlong)
    return true;
  }

  // ---- תפאורה לאורך המסלול: נבנית כשמתקרבים, נמחקת אחרי שעוברים ----
  const piece = (d, make, ahead = 260, behind = 110) => S.pieces.push({ d, make, ahead, behind, o: null });
  function layout() {
    piece(startS + 6, () => gantry(E, pose(startS + 6), line.half(startS), 'המירוץ הגדול', 'זינוק — כיכר העיר'), 300, 160);
    piece(startS + 3, () => checker(E, pose(startS + 3), line.half(startS)), 300, 160);
    piece(finS, () => gantry(E, pose(finS), line.half(finS), 'סיום', 'המגדלור'), 300, 1e4);
    piece(finS + 0.6, () => checker(E, pose(finS + 0.6), line.half(finS)), 300, 1e4);
    piece(finS - 0.8, () => { ribbon = makeRibbon(E, pose(finS), line.half(finS)); return ribbon.root; }, 300, 1e4);
    for (const [from, to, step] of line.bridges(E)) {
      if (to - from < 90 || to - from > 420) continue;
      const n = Math.max(3, Math.round((to - from) / step));
      for (let q = 0; q < n; q += 4) piece(from + ((q + 2) / n) * (to - from), () => arches(E, line, from, to, q, Math.min(n, q + 4), n), 330, 120);
    }
    for (const c of line.corners()) piece(c.s, () => chevrons(E, line, c), 200, 60);
    // צופים: [מרחק, צד (1 ימין, -1 שמאל), אורך, כמה]
    const c1 = line.corners()[0] ? line.corners()[0].mid : 86, f = finS;
    const Z = [[startS - 6, -1, 50, 28], [startS + 2, 1, 40, 14], [c1 + 6, -1, 26, 20], [c1 + 160, 1, 26, 16], [c1 + 160, -1, 26, 14], [545, 1, 22, 16], [650, 1, 30, 18], [650, -1, 30, 14], [880, -1, 30, 18], [1090, 1, 30, 18], [1290, -1, 30, 18], [1390, 1, 26, 18], [1500, 1, 26, 16], [1775, 1, 34, 22], [1905, -1, 30, 20], [1990, 1, 30, 18], [2085, 1, 26, 18], [f - 700, -1, 24, 18], [f - 610, 1, 30, 20], [f - 500, -1, 30, 18], [f - 400, 1, 30, 18], [f - 300, -1, 30, 16], [f - 215, 1, 30, 16], [f - 120, -1, 34, 14], [f - 30, 1, 46, 27], [f - 30, -1, 46, 27]];
    for (const [d, side, len, n] of Z) S.zones.push({ d: Math.max(0, d), side, len, n, on: null, seen: false });
  }

  // ---- צופים ----
  const C = E.api('city');
  function free(x, z) {
    if (C.onRoad(x, z) || (E.isWater(x, z) && k.ground(x, z) < 0.6)) return false;
    for (const b of C.collidersNear(x, z, 0.6) || []) if (x > b.minX - 0.4 && x < b.maxX + 0.4 && z > b.minZ - 0.4 && z < b.maxZ + 0.4) return false;
    return true;
  }
  function openZone(z) {
    const rnd = rand(Math.round(z.d * 7 + z.side * 3)), B = batch(), list = [], a = pose(z.d), y0 = k.ground(a.x, a.z), Y = (p) => k.ground(p.x, p.z) - y0;
    // המרחק של הגדר: המקום הפנוי הראשון אחרי שפת הכביש (מדרכה, חניה או דשא), לפי רוב הנקודות לאורך הקטע
    let H = line.half(z.d), best = -1;
    for (let o = 0; o <= 5; o += 0.5) { let ok = 0; for (let u = 0; u < z.len; u += z.len / 8) for (const w of [1.15, 2.4, 3.4]) { const q = pose(z.d + u, z.side * (line.half(z.d) + o + w)); if (free(q.x, q.z)) ok++; } if (ok > best + 2) { best = ok; H = line.half(z.d) + o; } }
    let any = false;
    for (let u = 0; u < z.len; u += 2.4) {
      const p = pose(z.d + u, z.side * (H + 1.15));
      if (!free(p.x, p.z)) continue;
      any = true;
      const x = p.x - a.x, zz = p.z - a.z, y = Y(p), ry = -p.h + Math.PI / 2, i0 = Math.round(u / 2.4);
      B.box(x, y + 1.02, zz, 2.3, 0.07, 0.07, '#dfe5ec', ry); B.box(x, y + 0.62, zz, 2.3, 0.55, 0.04, i0 % 2 ? '#d8412f' : '#1e4f9c', ry, 0.5); B.box(x, y + 0.14, zz, 2.3, 0.05, 0.05, '#dfe5ec', ry);
      B.box(x + Math.sin(p.h) * 1.15, y + 0.52, zz - Math.cos(p.h) * 1.15, 0.07, 1.04, 0.07, '#dfe5ec');
      // שרשרת דגלונים מעל הקהל, עמוד ונורה כל ארבעה פנלים
      const w = z.side * 3.6, px = x + Math.cos(p.h) * w, pz = zz + Math.sin(p.h) * w;
      if (i0 % 4 === 0) { B.box(px, y + 1.7, pz, 0.07, 3.4, 0.07, '#aeb8c4'); B.box(px, y + 3.45, pz, 0.26, 0.26, 0.26, '#fff0c0', 0, 1.5); }
      for (let i = 0; i < 4; i++) { const o = (i + 0.5) * 0.6, t = ((i0 % 4) * 2.4 + o) / 9.6; B.box(px + Math.sin(p.h) * o, y + 3.35 - 0.5 * Math.sin(t * Math.PI), pz - Math.cos(p.h) * o, 0.26, 0.26, 0.03, ['#ffd24a', '#e0301e', '#2f7fe0', '#f6f1e4'][(i + i0) % 4], ry, 0.75, Math.PI / 4); }
    }
    for (let n = 0, t = 0; any && n < z.n && t < z.n * 3 && crowd.list.length < 128; t++) {
      const row = n % 3, p = pose(z.d + rnd() * z.len, z.side * (H + 1.95 + row * 0.85 + rnd() * 0.3));
      if (!free(p.x, p.z) || list.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.55)) continue;
      const m = crowd.add({ x: p.x, z: p.z, h: p.h - (z.side * Math.PI) / 2 + (rnd() - 0.5) * 0.5, kind: row === 0 && rnd() < 0.5 ? 'kid' : undefined });
      if (m) list.push(m);
      n++;
    }
    const m = B.mesh();
    if (m) { m.position.set(a.x, y0, a.z); k.add(m); }
    z.on = { list, m }; z.got = list.length;
  }
  function decor(dt) {
    const p = E.pos(), d = S.mode === 'gather' ? startS : S.ps;
    if (S.mode === 'gather' && D(p, st.start) > 190) return;
    let built = false; // לא יותר מבנייה אחת בצעד
    for (const q of S.pieces) {
      const u = q.d - d;
      if (!q.o && !q.gone && !built && u < q.ahead && u > -q.behind) { q.o = q.make(); built = true; if (q.o) k.add(q.o); else q.gone = true; }
      else if (q.o && u < -q.behind) { drop(q.o); q.o = null; q.gone = true; }
    }
    for (const z of S.zones) {
      const u = z.d - d;
      if (!z.on && !z.seen && !built && u < 230 && u > -20) { openZone(z); z.seen = built = true; }
      else if (z.on && u + z.len < -55) { for (const a of z.on.list) crowd.remove(a); if (z.on.m) drop(z.on.m); z.on = null; }
    }
    if (ribbon) ribbon.tick(dt);
    // מריעים כשמכונית קרובה
    let near = S.mode === 'fin' || S.mode === 'open' ? 1 : 0;
    for (const z of S.zones) if (z.on && z.on.list.length) {
      const o = z.on.list[0];
      near = Math.max(near, 1 - clamp((D(p, o) - 25) / 70, 0, 1));
      if (lead) { const c = E.vehicle(lead.vid); if (c) near = Math.max(near, 1 - clamp((D(c, o) - 25) / 70, 0, 1)); }
    }
    crowd.cheer += (0.25 + 0.75 * near - crowd.cheer) * Math.min(1, dt * 2.5);
    crowd.face = S.mode === 'open' ? st.start : p;
    if ((S.cheerT -= dt) <= 0 && near > 0.6 && S.mode === 'run') { S.cheerT = 5.5; E.api('audio').play('cheer', { volume: 0.55 }); }
    // רכב שעולה על הקהל: זזים הצידה
    if (p.vid && Math.abs(p.speed) > 2) {
      const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
      for (const a of crowd.list) {
        const dx = a.x - p.x, dz = a.z - p.z, f = dx * fx + dz * fz, r = -dx * fz + dz * fx;
        if (f < -3 || f > 3 + Math.abs(p.speed) * 0.45 || Math.abs(r) > 2.1) continue;
        const go = (r >= 0 ? 1 : -1) * 5.5 * dt;
        a.x -= fz * go; a.z += fx * go; a.y = k.ground(a.x, a.z);
      }
    }
  }

  // ---- סצנת הזינוק ----
  function grid() {
    st.rivals.forEach((r, i) => {
      r.drv = createRacer(line, { off: [0.4, -1.8, 1.9][i % 3] }); r.own = true; r.drv.sync(E.vehicle(r.vid));
      r.drv.setEnd(finS); // אותו קו בדיוק כמו השחקן (נקודת הביקורת האחרונה נספרת על הסרט)
      V.setDamageMul(r.vid, 0.08);
      if (i === 0) lead = r;
    });
    const pv = E.pos().vid;
    if (pv) { V.setDamageMul(pv, 0.35); if (((E.vehicle(pv) || {}).damage || 0) > 0.05) V.repair(pv); }
    E.api('traffic').clearArea(st.start.x, st.start.z, 130);
  }
  function opening() {
    S.mode = 'open'; S.openT = 0; k.cinema(true);
    const at = { x: st.start.x, z: st.start.z, h: st.start.heading }, R = (r, f) => rel(at, r, f), y = k.ground(at.x, at.z);
    const cam = (r, f, h, r2, f2, h2, fov) => { const a = R(r, f), b = R(r2, f2); return { x: a.x, y: y + h, z: a.z, lx: b.x, ly: y + h2, lz: b.z, fov }; };
    const c = R(2.2, 0);
    k.npc('gideon', { ...R(0.75, 0.15), h: at.h + Math.PI / 2 }); k.look('gideon', { x: c.x, y: y + 1.0, z: c.z });
    k.npc('shuki', { ...R(5.0, 4.6), h: at.h + Math.PI - 0.5 }); k.look('shuki', { x: c.x, y: y + 1.1, z: c.z });
    let d1 = k.dolly(cam(-1.2, 36, 4.4, 0, 6, 3.4, 54), cam(-2.4, 13.5, 2.0, 0.6, 0, 1.3, 46), 9); // מעל הכביש: בצד הכיכר דגלוני הפסטיבל עוברים מול העדשה
    k.dialogue(s.opening.lines, {
      lock: false, holdCam: true,
      shots: { 'm30.01': 'hold', 'm30.02': cam(4.1, 2.5, 1.62, 0.75, 0.1, 1.45, 34), 'm30.03': cam(3.7, 3.1, 1.6, 1.15, 0.1, 1.35, 38) /* גדעון שומע אותו: בתוך הרכב החשוך לא רואים את יוסף, ובמקומו היה רק מכסה מנוע */, 'm30.04': cam(2.9, 1.5, 1.35, 5.0, 4.6, 1.5, 40), 'm30.08': 'hold' },
      onLine(id) {
        if (id !== 'm30.01') d1.stop();
        if (id === 'm30.04' && N) { N.wave('shuki', true); k.after(2.6, () => { if (N.get('shuki')) N.wave('shuki', false); }); }
        if (id === 'm30.08') { // גדעון הולך למכונית שלו ומתיישב, בזמן ששבתאי בקשר
          if (N && lead && N.get('gideon')) N.board('gideon', { vid: lead.vid, seat: 'driver', speed: 1.7 });
          d1 = k.dolly(cam(-0.4, 12.5, 1.15, 0, 0, 0.95, 44), cam(0.2, 8.6, 0.95, 0, 0, 0.9, 44), 7);
        }
      },
      then() { S.openDone = true; },
    });
  }
  const seated = () => { const r = N && N.riding('gideon'); return !r ? !N || !N.get('gideon') : r.phase === 'in'; };
  function closeOpening() {
    S.mode = 'count'; k.cinema(false);
    if (!seated()) k.gone('gideon');
    const at = { x: st.start.x, z: st.start.z, h: st.start.heading }, a = rel(at, 0.3, 9.5), y = k.ground(at.x, at.z);
    k.cam({ x: a.x, y: y + 0.85, z: a.z, lx: at.x, ly: y + 0.95, lz: at.z, fov: 46, sec: 1.9 });
  }

  // ---- השידור וההודעות לאורך הדרך ----
  const lineOf = (id) => { for (const g of [s.opening, s.onLead, s.onBehind, s.onBridge, s.along]) for (const l of (g && g.lines) || []) if (l.id === id) return l; return null; };
  function speak(id, kind) { if (S.said.has(id) || (kind !== 'msg' && k.busy())) return; S.said.add(id); const l = lineOf(id); if (l) k.say([l], kind); }
  function talkAlong() {
    const u = S.ps, first = !lead || lead.drv.progress() < u, had = (id) => S.said.has(id), c1 = line.corners()[0] ? line.corners()[0].mid : 86;
    if (u > c1 + 60 && !had('c1')) { S.said.add('c1'); speak(first ? 'm30.26' : 'm30.27', 'msg'); }
    if (u > S.bridge0 - 25) speak('m30.09', 'radio');
    if (u > S.bridge0 + 330) speak(first ? 'm30.05' : 'm30.07', 'radio');
    if (u > 1330 && first && had('m30.05')) speak('m30.06', 'radio');
    if (u > 1600 && (first ? !had('m30.05') : !had('m30.07'))) speak(first ? 'm30.05' : 'm30.07', 'radio');
    if (u > 2180) speak('m30.28', 'msg');
    if (u > 2330 && first) speak('m30.06', 'radio');
    if (u > finS - 780) speak('m30.29', 'msg');
    if (u > finS - 330) speak('m30.30', 'msg');
  }

  // ---- הקצב של היריבים ----
  // want — כמה מטרים גדעון רוצה להיות לפני השחקן: מוביל על הגשר התלוי, נעקף בכביש הטבעת, חוזר בגשר האי, וצמוד עד הסוף.
  // floor — מתחת לזה הוא לא יורד: מי שנוהג לאט מפסיד. top — הוא לא מדביק הכול: מי שנוהג היטב מנצח.
  function pace(dt) {
    const u = S.ps, end = u > finS - 380, soft = Math.pow(0.93, Math.min(5, losses));
    // המהירות של השחקן, מוחלקת: בלימה לפנייה לא מאטה את גדעון באותו רגע
    S.sp = S.sp == null ? 6 : S.sp + (Math.abs(E.pos().speed || 0) - S.sp) * Math.min(1, dt / 2.5);
    const want = u < 90 ? 8 : u < 640 ? 16 : u < 1350 ? -8 : u < 2060 ? 4 : u < 2560 ? 14 : u < finS - 420 ? 6 : u < finS - 220 ? 2 : -8;
    st.rivals.forEach((r, i) => {
      const d = r.drv, c = d.cfg, g = d.progress() - u, e = g - (i === 0 ? want : -28 - i * 22);
      // בקטע האחרון, כשהוא מוביל — הרצפה יורדת: מי שנוהג נקי ב-70 קמ"ש ונצמד אליו יכול לעקוף לפני הקו
      const floor = i === 0 ? (end && g > 4 ? 18 : 21.5) : 19;
      c.top = clamp(33 - e * 0.6, S.wait ? 8 : floor * soft, (end ? 34 : 52) * (losses > 1 ? soft : 1));
      // ניסיון חוזר: כשגדעון מוביל הוא נוסע במהירות קבועה (68, 60, 54 קמ"ש) ובצד, כך שאפשר לעקוף; מאחור — מדביק עד 12 מ' ונשאר צמוד, שיהיה מירוץ.
      // קבועה, ולא "קצת פחות מהשחקן": מי שנצמד לפגוש שלו היה מאט איתו, ושניהם זחלו. מי שנוהג עד הסוף מנצח
      // בקטע האחרון עוד 2.5 מ'/שנ' פחות: "נסה שוב" מתחיל שם מעמידה, 250 מ' ושתי פניות חדות לפני הקו
      if (losses) { const slow = [19, 16.5, 15][Math.min(3, losses) - 1] - (end ? 2.5 : 0); c.top = Math.min(c.top, g > -12 ? (g > -5 ? slow : Math.max(9, S.sp - 0.5)) : g > -60 ? Math.max(9, S.sp + 3) : 99); }
      c.grip = clamp(1 - e / 260, 0.88, end ? 1 : 1.12);
      if (i === 0) c.off = (end || losses) && Math.abs(g) < 40 ? (S.lat > 0 ? -1.9 : 1.9) : 0.4; // בקטע האחרון — לא חוסם: נתיב לכל אחד
      c.early = i === 0 && d.progress() < 130 ? 1 : 0;
      // חוסם: השחקן צמוד מאחור — זז לקו שלו לשתי שניות, ואז משאיר מקום לעקוף
      c.block = i === 0 && !losses && u > 380 && !end && g > 4 && g < 24 && k.t % 6 < 2.4 ? clamp(S.lat, -line.half(u) + 1.6, line.half(u) - 1.6) : null;
      const v = E.vehicle(r.vid);
      c.avoid = null;
      if (!v) return;
      const look = (os, ol, ov) => { const ds = os - d.progress(); if (ds > 0 && ds < 7 + Math.abs(v.speed) * 0.8 && Math.abs(ol - d.lat()) < 2.5 && (!c.avoid || ds < c.avoid.ds)) c.avoid = { ds, l: ol, v: ov }; };
      look(u, S.lat, E.pos().speed || 0);
      for (const q of st.rivals) if (q !== r) look(q.drv.progress(), q.drv.lat(), q.drv.speed());
      // חצה את הקו: ממשיך עוד קצת ומאט, לא בולם מול מי שמאחוריו
      if (r.finished != null) { r.own = false; c.top = 13; V.setControls(r.vid, d.progress() > finS + 45 ? { brake: 1 } : d.control(v, dt).controls); return; }
      // יריב שניזוק קשה, נפל למים או נתקע: חוזר לקו, מתוקן
      const tm = V.telemetry(r.vid);
      r.bad = (v.damage || 0) > 0.8 || (tm && tm.inWater) || d.lost() ? (r.bad || 0) + dt : 0;
      if (r.bad > 0.7) {
        const q = line.at(Math.min(finS - 60, d.progress() + 10), c.off);
        if (D(q, E.pos()) > 9) { r.bad = 0; V.repair(r.vid); V.teleport(r.vid, { x: q.x, z: q.z, heading: q.h }); d.sync(q); S.fixes = (S.fixes || 0) + 1; }
      }
    });
  }
  // הרכב של השחקן במים — חזרה לקו אחרי שנייה, במקום כישלון
  // מי שהחליק מהכביש ונעצר: אחרי שתי שניות חוזר לקו, ובינתיים היריבים מאטים (עד 14 שנ' לניסיון, ועוד 6 לכל הפסד) — לא מפסידים את הסיום בגלל קיר אחד
  function rescue(dt) {
    const p = E.pos(), tm = p.vid && V.telemetry(p.vid);
    S.wet = tm && tm.inWater ? S.wet + dt : 0;
    const off = Math.abs(S.lat) > line.half(S.ps) + 3.5, slow = Math.abs(p.speed || 0) < 3.5;
    S.wait = S.ps > 60 && (off || slow) && (S.waited || 0) < 14 + 6 * losses;
    if (S.wait) S.waited = (S.waited || 0) + dt;
    S.out = off && slow && S.ps > 60 ? (S.out || 0) + dt : 0;
    if (S.wet < 0.9 && S.out < 2) return;
    S.wet = S.out = 0;
    const q = line.at(clamp(S.ps - 6, startS, finS - 40), 1.5);
    E.api('ui').fade(true, 160);
    V.repair(p.vid); P.teleport(q.x, q.z, q.h);
    k.after(0.35, () => E.api('ui').fade(false, 350));
    k.note('חזרת למסלול — קדימה!');
  }

  return {
    enter() {
      keepNight(E); lowSeats(k);
      if (!st.course || !setCourse()) return; // אין מסלול — המירוץ הרגיל של ה-handler
      S.jobs = [() => { crowd = k.crowd(130); }, () => { const br = line.bridges(E); S.bridge0 = br[0] ? br[0][0] : 380; }, layout];
      S.ok = true;
      E.stepChanged(M);
    },
    tick(dt) {
      if (!S.ok) return undefined;
      if (S.jobs.length) { S.jobs.shift()(); return 'hold'; }
      const p = E.pos();
      if (st.phase === 'gather') {
        decor(dt);
        // גדעון ושוקי כבר על המדרכה כשמגיעים (הבנייה של דמות יקרה — אחת בצעד, ולא ברגע שהסצנה מתחילה)
        if (!quick && s.opening && D(p, st.start) < 120) { const at = { x: st.start.x, z: st.start.z, h: st.start.heading }; if (!S.sh) { S.sh = true; k.npc('shuki', { ...rel(at, 5.0, 4.6), h: at.h + Math.PI - 0.5 }); } else if (!S.gd) { S.gd = true; k.npc('gideon', { ...rel(at, -6.0, 3), h: at.h + Math.PI / 2 }); } }
        // "נסה שוב": ישר על הקו
        if (quick && p.vid && !S.jump && E.inRole(M, s.vehicle) && D(p, st.start) < 600) { S.jump = true; P.teleport(st.start.x, st.start.z, st.start.heading); }
        return undefined;
      }
      if (st.phase === 'count' && S.mode === 'gather') { S.mode = 'count'; grid(); if (!quick && s.opening) opening(); }
      if (S.mode === 'open') {
        S.openT += dt; decor(dt);
        for (const r of st.rivals) V.setControls(r.vid, { brake: 1 });
        if (!S.openDone || (!seated() && (S.walkT = (S.walkT || 0) + dt) < 4)) return 'hold';
        closeOpening();
      }
      if (st.phase === 'run' && S.mode !== 'fin') {
        if (S.mode !== 'run') { S.mode = 'run'; k.cam(null); if (N && N.get('shuki')) { N.wave('shuki', true); k.after(6, () => k.gone('shuki')); } }
        let q = line.near(p.x, p.z, S.hint);
        if (q.d > 45) q = line.near(p.x, p.z, 0, 0, line.pts.length); // קפיצה (חילוץ, טלפורט)
        S.hint = q.i; S.ps = q.s; S.lat = q.l;
        pace(dt); rescue(dt); talkAlong();
        if ((S.clr -= dt) <= 0) { // המסלול סגור לתנועה, לפני השחקן ולפני גדעון
          S.clr = 1;
          for (const [d, r] of [[S.ps + 170, 75], [lead ? lead.drv.progress() + 90 : 0, 60]]) { const a = pose(d); E.api('traffic').clearArea(a.x, a.z, r); }
        }
        // הסרט נקרע בידי הראשון שעובר
        const g = lead ? lead.drv.progress() : 0;
        if (ribbon && !ribbon.torn && (S.ps > finS - 1.5 || g > finS - 1.5)) { ribbon.cut(); S.first = S.ps > finS - 1.5 ? 'yosef' : 'gideon'; E.api('audio').play('cheer', { volume: 0.9 }); }
        // גדעון סיים והשחקן עוד רחוק: לא מריצים אותו עד הסוף
        if (lead && lead.finished != null && S.ps < finS - 40 && (S.over = (S.over || 0) + dt) > 2.5) { losses++; return { fail: 'race' }; }
      }
      decor(dt);
      if (S.mode === 'fin') {
        S.fin += dt;
        const v = E.vehicle(p.vid);
        if (v) V.setControls(p.vid, { brake: Math.abs(v.speed) > 1 ? 0.6 : 1 });
        for (const r of st.rivals) { const c = E.vehicle(r.vid); if (!c) continue; r.drv.cfg.top = r.drv.progress() > finS + 8 ? 3 : 24; V.setControls(r.vid, r.drv.control(c, dt).controls); }
      }
      return undefined;
    },
    // ניצחון: הסרט נקרע, הקהל מתפרץ, מצלמה בצד הדרך, והמסך נסגר אל הצוק
    finish() {
      if (!S.ok) return true;
      if (S.mode !== 'fin') {
        S.mode = 'fin'; losses = 0; k.cinema(true);
        P.setControlEnabled(false);
        if (ribbon) ribbon.cut();
        E.api('audio').play('cheer', { volume: 1 });
        const a = pose(finS + 26, -(line.half(finS) - 1.2)), b = pose(finS + 8), y = k.ground(a.x, a.z);
        k.cam({ x: a.x, y: y + 1.5, z: a.z, lx: b.x, ly: y + 1.9, lz: b.z, fov: 62, sec: 6, hold: true });
        E.flash('מקום ראשון!', 2600, 'ok');
        E.stepChanged(M);
      }
      if (S.fin > 3.6 && !S.dark) { S.dark = true; E.api('ui').fade(true, 500); }
      return S.fin > 4.3;
    },
    target: () => (S.mode === 'open' || S.mode === 'count' || S.mode === 'fin' ? null : undefined), // בלי טבעת מול המצלמה
    objective(base) {
      if (!S.ok) return undefined;
      if (S.mode === 'open' || S.mode === 'count') return 'המירוץ הגדול — מהכיכר עד המגדלור';
      if (S.mode === 'fin') return 'ניצחת!';
      if (S.mode !== 'run' || !lead) return base;
      const g = Math.round((lead.drv.progress() - S.ps) / 5) * 5, left = Math.max(0, Math.round((finS - S.ps) / 50) * 50);
      return `${g > 0 ? `גדעון ${g} מ' לפניך` : g < 0 ? `אתה מוביל · גדעון ${-g} מ' מאחור` : 'צמודים!'} · עוד ${left} מ' למגדלור`;
    },
    exit() { if (st.result && st.result.place > 1) losses++; const pv = E.pos().vid; if (pv) V.setDamageMul(pv, 1); if (!S.dark) E.api('ui').fade(false, 200); },
    debug: () => ({ mode: S.mode, ps: Math.round(S.ps), lat: Math.round(S.lat * 10) / 10, finS: Math.round(finS), startS, total: line && Math.round(line.total), fixes: S.fixes || 0, crowd: crowd && crowd.list.length, zones: S.zones.map((z) => [Math.round(z.d), z.side, z.got]), first: S.first, start: st.start, corners: line && line.corners().map((c) => [Math.round(c.s), c.dir]), lead: lead && Math.round(lead.drv.progress()) }),
    line: () => line, racer: (o) => createRacer(line, o), rivals: () => st.rivals, // לבדיקות: הבוט נוהג על אותו קו
  };
}

// ---------- על הצוק ----------
// הרחבה שבין דלת המגדלור לדרך: יוסף והצוות ליד הדלת, הקהל בחצי עיגול סביבם
export const CLIFF = { x: 209.5, z: 2050.6, h: Math.PI / 2 };
const CAST = { gideon: [0.05, 1.3], alon: [1.75, 2.35], mayor: [-1.95, 2.1], shabtai: [-2.35, 1.05], shuki: [2.75, 0.9], yoni: [2.5, -0.6] };
function cliffSet(k) {
  const E = k.E, crowd = k.crowd(100), r = rand(311), C = E.api('city'), y0 = k.ground(CLIFF.x, CLIFF.z);
  for (let i = 0, t = 0; i < 62 && t < 400; t++) {
    const a = -1.25 + r() * 2.5, d = 6.6 + Math.sqrt(r()) * 9, x = CLIFF.x + Math.cos(a) * d, z = CLIFF.z + Math.sin(a) * d;
    if ((Math.abs(z - 2050.2) < 1.3 && d < 9) || E.isWater(x, z) || crowd.list.some((q) => Math.hypot(q.x - x, q.z - z) < 0.75)) continue;
    if ((C.collidersNear(x, z, 1) || []).some((b) => x > b.minX - 0.5 && x < b.maxX + 0.5 && z > b.minZ - 0.5 && z < b.maxZ + 0.5)) continue;
    crowd.add({ x, z, h: headingOf(CLIFF.x - x, CLIFF.z - z) }); i++;
  }
  // פנסי עמוד (זוהר בלבד)
  const B = batch();
  for (const [q, f] of [[-4.6, 3.4], [4.6, 3.4], [-6.4, 9], [6.4, 9]]) {
    const p = rel(CLIFF, q, f), y = k.ground(p.x, p.z) - y0, x = p.x - CLIFF.x, z = p.z - CLIFF.z;
    B.box(x, y + 1.5, z, 0.09, 3.0, 0.09, '#5b6470'); B.box(x, y + 0.08, z, 0.5, 0.16, 0.5, '#5b6470'); B.box(x, y + 3.15, z, 0.34, 0.34, 0.34, '#ffe2a0', 0.785, 1.7);
  }
  const m = B.mesh(); m.position.set(CLIFF.x, y0, CLIFF.z); k.add(m);
  return crowd;
}

function cliffStage(k) {
  const { E, s, V, P, N } = k, U = E.api('ui');
  const S = { mode: 'dark', t: 0, at: 0, pv: null };
  let crowd = null;
  const jobs = []; // בנייה כבדה — אחת בכל צעד, כשהמסך שחור
  const R = (r, f) => rel(CLIFF, r, f);
  function stand() {
    if (E.pos().vid) P.exit(true);
    P.teleport(CLIFF.x, CLIFF.z, CLIFF.h);
    if (S.pv && V.get(S.pv)) V.teleport(S.pv, { x: 238, z: 2054.6, heading: -Math.PI / 2 + 0.25 });
    for (const [id, [r, f]] of Object.entries(CAST)) jobs.push(() => { const p = R(r, f); k.npc(id, { x: p.x, z: p.z, h: headingOf(CLIFF.x - p.x, CLIFF.z - p.z) }); });
    jobs.push(() => k.crowd(100), () => { crowd = cliffSet(k); crowd.face = CLIFF; crowd.cheer = 1; });
  }
  function talk() {
    const y = k.ground(CLIFF.x, CLIFF.z), c = (r, f, h, r2, f2, h2, fov) => { const a = R(r, f), b = R(r2, f2); return { x: a.x, y: y + h, z: a.z, lx: b.x, ly: y + h2, lz: b.z, fov }; };
    const d = k.dolly(c(6.5, 23, 9.5, 0, -8, 9, 60), c(4.2, 11, 3.2, -0.4, -4, 3.9, 60) /* האנשים מעל הכתובית */, 6.5);
    k.dialogue(s.lines, {
      wide: c(3.4, 8.6, 2.5, -0.6, -2, 3.6, 58), shots: { 'm30.10': 'hold', 'm30.11': c(-1.25, -0.75, 1.62, 0.1, 0.75, 1.56, 42) /* מאחורי הכתף של יוסף: רואים את הפנים של גדעון ואת לחיצת היד */ }, holdCam: true,
      onLine(id) {
        if (id !== 'm30.10') { d.stop(); crowd.cheer = 0.18; }
        if (id === 'm30.11') { k.pose('give'); k.after(3.2, () => k.pose(null)); } // לחיצת היד
        if (id === 'm30.13') k.after(2, () => { crowd.cheer = 0.7; });
        if (id === 'm30.14' && N) N.point('shabtai', true);
      },
      then() { S.mode = 'done'; k.cam(null); },
    });
  }
  return {
    enter() { keepNight(E); k.cinema(true); U.fade(true, 250); S.pv = E.pos().vid; if (S.pv) V.setControls(S.pv, { brake: 1 }); },
    tick(dt) {
      S.t += dt;
      if (S.mode === 'dark' && S.t > 0.6) { S.mode = 'set'; S.at = S.t; stand(); }
      else if (S.mode === 'set' && jobs.length) jobs.shift()();
      else if (S.mode === 'set' && S.t > S.at + 0.5) { S.mode = 'talk'; U.fade(false, 700); talk(); }
      return S.mode === 'done' ? 'done' : 'hold';
    },
    objective: () => 'על צוק המגדלור',
    target: () => null,
    exit() { P.teleport(CLIFF.x, CLIFF.z, -Math.PI / 2); U.fade(false, 300); }, // הפנים אל דלת המגדלור: "היכנס למגדלור" — ורואים אותו
  };
}

// ---------- ההדלקה ----------
function lightStage(k) {
  const { E, st, s, N } = k;
  const S = { mode: 'walk', t: 0 };
  const jobs = [];
  let L = null, hold = null, crowd = null, fin = null, credits = null, fw = null;
  function build() {
    L = lighthouseRoom(k);
    if (E.flag('lighthouse_lit')) E.setFlag('lighthouse_lit', false); // נטען באמצע הסיום: מושכים את הידית שוב, והאור שוב נדלק
    L.gear(true); L.lever(0); L.spin(0); L.lamp(true); L.prints(false); L.wind(0.15);
    // שבתאי מחכה בפנים, ליד הידית — לא בדרך אליה. כל השאר נבנה דבר אחד בצעד
    k.npc('shabtai', { ...L.A.waitLever, y: L.F });
    jobs.push(() => k.crowd(100), () => { crowd = cliffSet(k); crowd.face = TOWER; crowd.cheer = 0.3; });
    for (const [id, [r, f]] of Object.entries(CAST)) if (id !== 'shabtai') jobs.push(() => { const p = rel(CLIFF, r < 0 ? r - 0.9 : r + 0.9, f); k.npc(id, { x: p.x, z: p.z, h: headingOf(TOWER.x - p.x, TOWER.z - p.z) }); k.look(id, { x: TOWER.x, y: L.F + 8, z: TOWER.z }); });
    jobs.push(() => { fw = createFireworks(k, { vol: 0.5 }); // בסיום הם רקע: המוזיקה והקולות נשמעים מעליהם
    }, () => fw.warm()); // קומפילציה בזמן ההליכה פנימה, לא ברגע עצמו
    hold = k.holdF({ at: L.A.standLever, r: 2.4, sec: 4.6, label: 'משוך את הידית לאט', pose: 'pull', onProgress(q) { L.lever(ease(q)); L.spin(q * q * 1.5); if (q > (S.creak || 0)) { S.creak = q + 0.24; k.sound('creak'); } }, onDone: ignite });
  }
  function ignite() {
    S.mode = 'spin'; S.t = 0;
    L.lever(1); L.spin(2.4);
    k.lock(true); k.cinema(true); // עד סוף השלב
    k.cam({ ...L.shot('mech'), sec: 4, hold: true });
    k.sound('clank'); k.sound('ratchet');
  }
  // מכוניות המתחרים חנו לרוחב היציאה משביל המגדלור, ומשם יוצאים לפתיחת המטה (g5) — מתפנות כשהמצלמה גבוה מעל העיר
  const clearRivals = () => { const pv = E.pos().vid; for (const vid of k.M.npcs.splice(0)) if (vid !== pv) { try { E.api('vehicles').despawn(vid); } catch { /* */ } } };
  return {
    enter() { keepNight(E); st.req = null; },
    tick(dt) {
      S.t += dt;
      const p = E.pos();
      if (!L) { if (D(p, TOWER) < 150) build(); return 'hold'; }
      if (jobs.length) jobs.shift()();
      st.req = p.vid && D(p, TOWER) < 45 ? { foot: true } : null;
      if (S.mode === 'walk') {
        if (L.inside() && !S.in) { S.in = true; k.look('shabtai', { x: p.x, y: L.F + 1.6, z: p.z }); }
        // הרפה מהידית — היא חוזרת לאט, והמנגנון נעצר
        if (!hold.on && hold.k > 0) { hold.k = Math.max(0, hold.k - dt * 0.25); L.lever(ease(hold.k)); L.spin(0); if (S.camOn) { S.camOn = false; k.cam(null); } }
        if (hold.on && !S.camOn) { S.camOn = true; k.cam({ ...L.shot('lever'), sec: 9, hold: true }); }
      } else if (S.mode === 'spin') {
        if (S.t > 1.6 && !S.lamp) { S.lamp = true; k.cam({ ...L.shot('wide'), sec: 4, hold: true }); L.spin(4.5); L.headlights(1); k.sound('swell'); }
        if (S.t > 3.2 && !jobs.length) { S.mode = 'finale'; keepNight(E, 3); fin = finale(k, { L, crowd, cliff: CLIFF, lines: s.lines, credits: CREDITS_AT_M30, fw }); }
      } else {
        if ((S.live = (S.live || 0) + dt) > 5) { S.live = 0; k.alive(); }
        const over = fin.tick(dt);
        if (over && S.mode === 'finale') clearRivals();
        if (S.mode === 'finale' && over) { if (CREDITS_AT_M30) { S.mode = 'credits'; credits = playCredits(E, { onDone: () => { S.credDone = true; } }); } else S.mode = 'out'; }
        if (S.mode === 'credits') { credits.tick(); if (S.credDone) S.mode = 'out'; }
        if (S.mode === 'out') return 'done'; // exit מחזיר את יוסף, המצלמה והשליטה
      }
      return 'hold';
    },
    interact: () => !!hold && S.mode === 'walk' && !E.pos().vid && L.inside() && hold.press(),
    target() {
      if (S.mode !== 'walk') return null;
      if (!L) return { x: TOWER.x + 9.4, z: TOWER.z, radius: 6, label: 'המגדלור' };
      return L.way('הדלת') || (hold.near() ? null : { ...L.A.standLever, radius: 1.1, label: 'הידית האדומה' });
    },
    objective() {
      if (S.mode === 'credits') return 'טורבו סיטי';
      if (S.mode !== 'walk') return 'המגדלור דולק';
      if (!L) return 'חזור אל המגדלור';
      return (L.inside() && hold.objective()) || (L.inside() ? 'גש אל הידית האדומה' : 'היכנס למגדלור');
    },
    skip() { if (S.mode === 'finale') { fin.skip(); return true; } if (S.mode === 'credits') { credits.skip(); return true; } return false; },
    exit() { if (credits) credits.close(); if (fin) fin.end(); st.req = undefined; void N; },
    debug: () => ({ mode: S.mode, hold: hold && hold.k, shot: fin && fin.shot() }),
    jump: (n) => fin && fin.jump(n),
  };
}

// בבדיקות (?test) הבמה הפעילה חשופה ב-window.__m30 (debug, line)
const seen = (make) => (k) => { const g = make(k); if (typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) window.__m30 = g; return g; };
export const STAGES = { 'm30.race': seen(raceStage), 'm30.cliff': seen(cliffStage), 'm30.light': seen(lightStage) };

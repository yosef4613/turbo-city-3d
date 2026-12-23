// במות: m28 המגדלור, m29 ערב הפתיחה. החתימה — stage.js; הערכה — ch56_kit.js; הכיכר עצמה — ch56_festival_set.js.
import { SQ, SPOTS, fest } from './ch56_festival_set.js';
import { dist, fx, fz, headingOf } from './ch56_kit.js';
import { makeProp } from './props.js';
import { realState } from './real.js';

const line = (s, id) => (s.lines || []).find((l) => l.id === id);
const lines = (s, ...ids) => ids.map((id) => line(s, id)).filter(Boolean);

// ---------- דרך סביב הבמה: אם הקו הישר עובר דרכה — קודם אל הפינה ----------
const SB = { x0: SQ.x - SQ.D / 2 - 0.5, x1: SQ.x + SQ.D / 2 + 0.5, z0: SQ.z - SQ.W / 2 - 1.7, z1: SQ.z + SQ.W / 2 + 1.7 };
function crosses(a, b) {
  for (let i = 1; i < 24; i++) { const u = i / 24, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; if (x > SB.x0 && x < SB.x1 && z > SB.z0 && z < SB.z1) return true; }
  return false;
}
function around(p, goal) {
  if (!crosses(p, goal)) return goal;
  const C = [[SB.x0 - 1, SB.z0 - 1], [SB.x0 - 1, SB.z1 + 1], [SB.x1 + 1, SB.z0 - 1], [SB.x1 + 1, SB.z1 + 1]].map(([x, z]) => ({ x, z }));
  let best = null, bd = 1e9;
  for (const c of C) { if (dist(p, c) < 1.3 || crosses(p, c)) continue; const d = dist(p, c) + dist(c, goal) + (crosses(c, goal) ? 14 : 0); if (d < bd) { bd = d; best = c; } }
  return best || goal;
}

// השעון רץ דקת משחק בשנייה: שחקן איטי מגיע לבוקר באמצע הערב. כל שלב מוודא שעדיין חשוך, אחרת חוזרים לשעה של הסיפור
const eveningOk = (h) => h >= 17 || h < 3.5, nightOk = (h) => h >= 20 || h < 3.5;
const keepDark = (E, name) => { if (!(name === 'night' ? nightOk : eveningOk)(E.tod())) E.setTimeOfDay(name); };

// ---------- m29.s1 — הרמקולים: טכנאי ליד דלת התחנה, והפריקה מאחורי הבמה ----------
function m29Speakers(k) {
  const { st, E, s } = k;
  let tech = false, told = false, near = false, moved = false;
  const spot = (p) => ({ x: p.x, z: p.z, h: SQ.h });
  return {
    enter() { keepDark(E, 'evening'); st.drop = { ...SPOTS.unload, label: 'מאחורי הבמה' }; st.spots = [spot(SPOTS.speakerR), spot(SPOTS.speakerL)]; },
    tick() {
      const p = E.pos(), ph = st.phase, L = st.rp && st.rp.list;
      if (!tech && L && L[0] && (ph === 'go' || ph === 'pick') && dist(p, L[0].group.position) < 130) {
        // הטכנאי עומד ליד הרמקולים
        tech = true;
        const a = L[0].group.position, b = (L[1] || L[0]).group.position, dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1;
        k.npc('fest_tech', { x: a.x - (dx / n) * 1.1, z: a.z - (dz / n) * 1.1, h: headingOf(p.x - a.x, p.z - a.z) }, { look: 'worker' });
        if (k.N) k.N.wave('fest_tech', true);
        k.after(4, () => { if (k.N && k.N.get('fest_tech')) k.N.wave('fest_tech', false); });
      }
      if (tech && ph === 'pick' && !told && dist(p, L[0].group.position) < 5) { told = true; k.look('fest_tech', { x: p.x, z: p.z }); k.note('הטכנאי: "שני הרמקולים בדוקים. בזהירות עם המשקל."'); }
      if (ph === 'drop' && !near && st.t0 != null && k.M.t - st.t0 > 16 && !E.busy(k.M)) { near = true; k.say([{ char: 'rivi', text: 'הרחובות סביב הכיכר מלאים אנשים. תיכנס מרחוב הספר — הפריקה מאחורי הבמה.' }], 'msg'); }
      if (ph === 'install' && !moved) { moved = true; st.spots[0] = st.spots[1]; } // מחברים ליד הרמקול השני, שם כבר עומדים
      return undefined;
    },
    target() {
      if (st.phase !== 'place' && st.phase !== 'install') return undefined;
      const sp = st.spots[st.phase === 'install' ? 0 : Math.min(1, st.rp.placed)], p = E.pos();
      if (dist(p, sp) <= 2) return undefined;
      const w = around(p, sp);
      return { x: w.x, z: w.z, radius: 1.4, label: s.prop.dropLabel || '' };
    },
  };
}

// הרמקולים ליד הבמה כשמתחילים ישר משלב 2 / 3
function ensureSpeakers(k) {
  if ((realState(k.E).placed || []).includes('speaker')) return;
  for (const p of [SPOTS.speakerL, SPOTS.speakerR]) { const o = makeProp('speaker'); o.group.position.set(p.x, SQ.y, p.z); o.group.rotation.y = Math.PI / 2; k.add(o.group); k.onDispose(() => o.dispose()); }
}
const ready = () => { const f = fest(); return f && f.people && f.cast ? f : null; };
const eye = (x, y, z, lx, ly, lz, fov) => ({ x, y: SQ.y + y, z, lx, ly: SQ.y + ly, lz, fov });
// העמידה ליד הספסל של מנשה (לצידו, הפנים לבמה)
const bench = () => { const b = SPOTS.bench; return { x: b.x + Math.cos(b.h) * 1.75, z: b.z + Math.sin(b.h) * 1.75, h: b.h }; };
const toSquare = () => ({ x: SPOTS.unload.x, z: SPOTS.unload.z, radius: 20, label: 'הכיכר' });

// ---------- m29.s2 — "בדיקה, אחת שתיים", ואז מסתובבים בקהל ----------
function m29Mingle(k) {
  const { s, st, E, N } = k;
  let phase = 'wait', cur = null;
  const list = [
    { id: 'zeev', name: 'זאב', line: 'm29.10' }, { id: 'shmuel', name: 'שמואל', line: 'm29.09' }, { id: 'yoni', name: 'יוני', line: 'm29.12' },
  ].map((q) => ({ ...q, done: false, at: SPOTS[q.id] }));
  const left = () => list.filter((q) => !q.done);
  const nearest = () => { const p = E.pos(); return left().sort((a, b) => dist(p, a.at) - dist(p, b.at))[0]; };
  const front = (q) => ({ x: q.at.x + fx(q.at.h) * 1.35, z: q.at.z + fz(q.at.h) * 1.35 });
  function talk(q) {
    cur = q; phase = 'talk';
    k.npc(q.id, q.at, { force: false, keep: true });
    const say = () => k.dialogue(lines(s, q.line), { then: () => {
      q.done = true; phase = 'walk'; cur = null; k.dirty();
      if (N) N.wave(q.id, true);
      k.after(1.6, () => { if (N && N.get(q.id)) N.wave(q.id, false); });
    } });
    if (q.id !== 'shmuel') { say(); return; }
    // שמואל: זיקוק ניסיון עולה מאחורי העירייה, ורק אז הוא אומר את השורה שלו
    k.lock(true);
    const f = fest();
    if (f.fw) f.fw.launch({ x: 1862, z: 1712, y: SQ.y + 62, kind: 'ball', color: '#ffcf4a', color2: '#4fb4ff', size: 0.9, rise: 1.1 });
    if (N) N.lookAt('shmuel', 1846, 70, 1709);
    k.cam({ ...eye(q.at.x + 4.6, 1.5, q.at.z + 1.7, 1900, 17, 1712, 58), sec: 3, hold: true });
    f.cheer(0.5, 1.5);
    k.after(1.9, say);
  }
  return {
    enter() { keepDark(E, 'evening'); },
    tick() {
      const f = ready(), p = E.pos();
      st.req = dist(p, SPOTS.mic) < 75 ? { foot: true } : null;
      if (!f) return 'hold';
      if (phase === 'wait') {
        phase = 'walk'; ensureSpeakers(k);
        k.npc('mordechai', SPOTS.host, { force: false, keep: true });
        const q = SPOTS.host;
        if (dist(p, q) < 70 && !p.vid) {
          phase = 'test'; k.lock(true);
          if (N) N.talk('mordechai', true);
          k.cam({ ...eye(q.x + 5.2, 1.9, q.z - 2.2, q.x, 2.5, q.z + 0.5, 42), sec: 2.4, hold: true });
          k.note('מרדכי: "בדיקה… אחת, שתיים. שומעים אותי?"');
          k.after(2.3, () => { if (N) N.talk('mordechai', false); f.cheer(1, 2.6); k.sound('cheer'); k.note('הקהל: "שומעיייים!"'); k.cam({ ...eye(1925, 4.6, 1714, 1950, 0.6, 1722, 56), sec: 2.6, hold: true }); });
          k.after(4.8, () => { k.cam(null); k.lock(false); phase = 'walk'; k.dirty(); });
        }
      }
      if (phase === 'walk' && !p.vid) {
        const q = left().find((x) => dist(p, front(x)) < 1.5);
        if (q) talk(q);
        else if (!left().length && dist(p, bench()) < 1.7) return 'done';
      }
      return 'hold';
    },
    interact() { const p = E.pos(); if (phase !== 'walk' || p.vid) return false; const q = left().find((x) => dist(p, x.at) < 4.2); if (!q) return false; talk(q); return true; },
    target() {
      if (phase === 'talk' || phase === 'test') return null;
      const q = nearest(), p = E.pos();
      if (dist(p, SPOTS.mic) > 110) return toSquare();
      const w = around(p, q ? front(q) : bench());
      return { x: w.x, z: w.z, radius: 1.3, label: q ? q.name : 'הספסל של מנשה' };
    },
    objective() {
      if (phase === 'test') return 'הרמקולים מחוברים';
      if (cur) return `מדברים עם ${cur.name}`;
      const n = left().length;
      return n ? `הסתובב בכיכר ודבר עם החברים (${3 - n}/3)` : 'מנשה יושב על ספסל בקצה הכיכר — לך אליו';
    },
  };
}

// ---------- m29.s3 — הנאום הקצר, המקהלה והזיקוקים ----------
const OFFSHORE = [{ x: 112, z: 1925 }, { x: 80, z: 2010 }, { x: 92, z: 1850 }];
const BAY = [{ x: 640, z: 1960 }, { x: 560, z: 2010 }, { x: 610, z: 1880 }], NEARBY = [{ x: 1862, z: 1712 }, { x: 1846, z: 1698 }, { x: 1868, z: 1688 }];
// השיר: מנגינה מקורית, איטית וחגיגית, ואז גדלה (המלחין המקומי — כלים, בלי מילים)
const SONG = {
  len: 62, sfx: [], amb: [],
  cues: [
    { t0: 0, t1: 17.2, bpm: 84, ch: 'D A/C# Bm G D G A D', cb: 3, pad: 'str', padV: 0.6, bass: 'cello', arp: 'harp', arpR: 0.5, arpV: 0.35, v: 0.85, fadeIn: 0.4, mel: { i: 'flute', s: 'A4:1 D5:1 E5:1 F#5:2 E5:1 D5:1 F#5:1 A5:1 G5:3 F#5:1 E5:1 D5:1 B4:2 D5:1 C#5:1 E5:1 A4:1 D5:3', v: 0.62, loop: 1, dbl: 'str', dblV: 0.55 } },
    { t0: 17.2, t1: 60, bpm: 96, ch: 'D G A D Bm Em A D', cb: 4, pad: 'str', padV: 0.6, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.35, timp: 1, timpEvery: 2, startCym: 1, roll: 1.2, end: 'hit', v: 0.95, mel: { i: 'brass', s: 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:3 r:1 B4:1 D5:1 F#5:2 G5:1 F#5:1 E5:2 A5:1.5 G5:.5 E5:1 C#5:1 D5:4', v: 0.5, loop: 1, dbl: 'str', dblV: 0.6 } },
  ],
};
function m29Show(k) {
  const { s, st, E, N } = k;
  let phase = 'go', shot = null, song = false, end = false;
  const A = () => E.api('audio');
  const stopSong = () => { if (song) { song = false; try { A().stopMusic('fest-song'); } catch { /* */ } } };
  const cut = (c, sec) => { if (shot) shot.stop(); shot = null; k.cam({ ...c, sec: sec || 4, hold: true }); };
  const move = (a, b, sec) => { if (shot) shot.stop(); shot = k.dolly(a, b, sec); };
  // צילום פנים: מרחק קדימה, הצידה, גובה המצלמה
  const face = (at, a, r, y, fov = 40) => { const b = at.y - SQ.y; return eye(at.x + fx(at.h) * a + Math.cos(at.h) * r, b + y, at.z + fz(at.h) * a + Math.sin(at.h) * r, at.x, b + 1.5, at.z, fov); };
  const over = () => k.dead || end;
  k.onDispose(stopSong);
  k.every(4, () => { if (phase === 'choir' || phase === 'fire') k.alive(); }); // רצף ארוך בלי דיבור — שומר השליטה לא משחרר אותו

  function speech(f) {
    phase = 'speech';
    // ערב עמוק יותר — בתוך החיתוך הראשון, בלי מסך שחור
    if (E.tod() >= 17 && E.tod() < 20.2) { try { E.api('core').setTime(20.2); } catch { /* */ } }
    k.npc('mordechai', SPOTS.host, { keep: true }); k.npc('mayor', { ...SPOTS.mic }, { keep: true }); k.npc('menashe', SPOTS.bench, { force: false, keep: true });
    if (N) for (const id of ['mordechai', 'mayor']) N.lookAt(id, 1955, SQ.y + 1.2, 1719);
    const y = face(SPOTS.mic, 3.1, 0.9, 1.7), m = face(SPOTS.host, 3.1, -0.9, 1.75);
    const two = eye(SQ.x + 11.5, 2.5, SQ.z - 1.2, SQ.x + 2.6, 2.5, SQ.z - 0.4, 42);
    k.dialogue(lines(s, 'm29.04', 'm29.05', 'm29.06', 'm29.07', 'm29.08'), {
      holdCam: true, lock: false,
      shots: { 'm29.04': 'hold', 'm29.05': y, 'm29.06': two, 'm29.07': y, 'm29.08': m },
      onLine: (id) => {
        if (id === 'm29.04') move(eye(1984, 13, 1742, 1934, 1.5, 1718, 50), eye(1968, 8.5, 1735, 1930, 2, 1718, 46), 9);
        else if (shot) { shot.stop(); shot = null; }
        if (N) for (const w of ['mordechai', 'mayor']) N.lookAt(w, 1955, SQ.y + 1.2, 1719); // מדברים אל הקהל, לא אל יוסף
        if (id === 'm29.08') { f.cheer(0.9, 2.5); k.sound('cheer'); }
      },
      then: () => choir(f),
    });
  }
  function choir(f) {
    if (over()) return;
    phase = 'choir'; k.dirty();
    // מרדכי עובר לדוכן המנצח, ראש העיר זז הצידה
    k.npc('mordechai', { ...SPOTS.conduct, h: SQ.h + Math.PI, y: SPOTS.conduct.y + 0.16 }, { keep: true });
    k.npc('mayor', { ...SQ.p(5.6, 2.2, SQ.H), h: SQ.h - 0.6 }, { keep: true });
    if (N) N.lookAt('mordechai', SQ.x - 3, SQ.y + 2.6, SQ.z);
    f.sing(true);
    if (!song) { try { song = !!A().placeMusic('fest-song', { spec: SONG, volume: 0.9 }); } catch { song = false; } }
    // המנצח: ידיים בתנועה (talk) והנפה של היד בתחילת כל משפט
    let up = false;
    const beat = () => { if (over()) return; if (N && N.get('mordechai')) { up = !up; N.talk('mordechai', true); N.wave('mordechai', up); } k.after(up ? 1.1 : 1.7, beat); };
    beat();
    move(eye(SQ.x + 9.5, 2.6, SQ.z - 5.5, SQ.x - 2.4, 2.9, SQ.z + 0.6, 40), eye(SQ.x + 6.6, 2.9, SQ.z + 3.6, SQ.x - 2.6, 2.9, SQ.z - 0.4, 40), 8.5);
    // מאחורי המקהלה: מרדכי מנצח, ומאחוריו כל הכיכר
    k.after(8.5, () => { if (phase === 'choir') move(eye(SQ.x - 3.9, 4.5, SQ.z + 3.4, SQ.x + 5, 1.7, SQ.z - 1, 54), eye(SQ.x - 3.9, 4.6, SQ.z + 1.2, SQ.x + 5, 1.7, SQ.z - 0.6, 54), 5.5); });
    k.after(14, () => { if (phase === 'choir') fire(f); });
  }
  function fire(f) {
    if (over()) return;
    phase = 'fire'; k.dirty();
    const T = (sec, fn) => k.after(sec, () => { if (!over() && phase === 'fire') fn(); });
    let show = null;
    const start = (sec, o) => { if (show) show.stop(); show = f.fw.show(sec, o); };
    const b = SPOTS.bench, bs = (r, q, y) => eye(b.x + Math.cos(b.h) * r + fx(b.h) * q, y, b.z + Math.sin(b.h) * r + fz(b.h) * q, 0, 0, 0);
    // 1: מאחורי הקהל — הזיקוקים עולים מעל הבמה והעירייה
    NEARBY.forEach((q, i) => f.fw.launch({ ...q, y: SQ.y + 72 + i * 10, kind: ['ball', 'willow', 'ring'][i], size: 1.1, rise: 0.7 + i * 0.35 }));
    start(11, { sites: NEARBY, y: [SQ.y + 66, SQ.y + 104], size: 1.1, rate: 1.4, finale: 0 });
    f.cheer(1, 10); k.sound('cheer');
    move(eye(1988, 2.7, 1729, 1902, 40, 1710, 60), eye(1981, 2.4, 1726, 1902, 43, 1710, 60), 4.6);
    // 2: הילדים בשורה הראשונה
    T(4.6, () => move(eye(1931.4, 1.5, 1707.5, 1937.5, 1.25, 1712.5, 44), eye(1931.4, 1.5, 1709.5, 1937.5, 1.25, 1714, 44), 2.7));
    // 3: מנשה על הספסל — קודם מעבר לכובעים, ואז הפנים שלו
    T(7.3, () => { if (N) N.lookAt('menashe', 1880, 60, 1700); const c = bs(0.75, -2.3, 1.55); cut({ ...c, lx: 1910, ly: SQ.y + 17, lz: 1716, fov: 56 }); });
    T(10, () => {
      const c = bs(0.7, 2.4, 1.35);
      cut({ ...c, lx: b.x, ly: SQ.y + 1.05, lz: b.z, fov: 40 });
      k.dialogue(lines(s, 'm29.15'), { cam: false, lock: false, holdCam: true });
      if (N) N.lookAt('menashe', 1880, 60, 1700);
    });
    // 4: המפרץ (מנשה ממשיך לדבר מעל התמונה), ואז המגדלור החשוך
    T(11.6, () => start(7, { sites: BAY, y: [95, 175], size: 2.5, rate: 1.5, finale: 0 }));
    T(13, () => move({ x: 905, y: 17, z: 1905, lx: 420, ly: 62, lz: 2010, fov: 52 }, { x: 885, y: 22, z: 1912, lx: 420, ly: 66, lz: 2005, fov: 50 }, 5.8));
    T(17.4, () => start(7, { sites: OFFSHORE, y: [90, 175], size: 2.3, rate: 1.6, finale: 3 }));
    T(18.8, () => move({ x: 452, y: 8, z: 2392, lx: 178, ly: 58, lz: 2060, fov: 46 }, { x: 436, y: 11, z: 2384, lx: 182, ly: 62, lz: 2060, fov: 44 }, 5.8));
    // 5: חזרה לכיכר — הסיום
    T(23.4, () => start(9, { sites: NEARBY, y: [SQ.y + 66, SQ.y + 116], size: 1.25, rate: 1.7, finale: 6 }));
    T(24.6, () => { f.cheer(1, 9); k.sound('cheer'); move(eye(1999, 9, 1736, 1900, 45, 1708, 62), eye(1991, 13, 1732, 1900, 45, 1708, 62), 8.8); });
    T(34, () => finish(f));
  }
  function finish(f) {
    if (over()) return;
    end = true; phase = 'end';
    if (shot) shot.stop();
    k.cam(null); k.lock(false); f.cheer(0.8, 4);
    k.after(0.6, () => { phase = 'out'; });
  }
  return {
    enter() { keepDark(E, 'evening'); },
    tick() {
      const f = ready(), p = E.pos();
      if (phase === 'out') return 'done';
      if (phase !== 'go') { if (!f) return 'done'; return 'hold'; }
      st.req = dist(p, SPOTS.mic) < 75 ? { foot: true } : null;
      if (f && !p.vid && dist(p, bench()) < 2.4) {
        keepDark(E, 'evening'); ensureSpeakers(k); st.req = null; k.lock(true);
        const b = bench();
        try { k.P.teleport(b.x, b.z, b.h); } catch { /* */ }
        speech(f); k.dirty();
      }
      return 'hold';
    },
    // F: מדלג על המקהלה / הזיקוקים (בזמן דיבור — המנוע מדלג על השורה)
    interact() {
      const f = ready();
      if (!f || E.busy(k.M)) return false;
      if (phase === 'choir') { fire(f); return true; }
      if (phase === 'fire') { finish(f); return true; }
      return false;
    },
    target() { if (phase !== 'go') return null; const p = E.pos(); if (dist(p, SPOTS.mic) > 110) return toSquare(); const w = around(p, bench()); return { x: w.x, z: w.z, radius: 1.6, label: 'הספסל של מנשה' }; },
    objective() { return phase === 'go' ? 'עמוד ליד מנשה — הפתיחה מתחילה' : 'ערב הפתיחה של הפסטיבל'; },
  };
}

export const STAGES = { m29_speakers: m29Speakers, m29_mingle: m29Mingle, m29_show: m29Show };

// במות: m28 המגדלור, m29 ערב הפתיחה. החתימה — stage.js; הערכה — ch56_kit.js; הכיכר עצמה — ch56_festival_set.js.
import * as THREE from 'three';
import { SQ, SPOTS, fest, baker } from './ch56_festival_set.js';
import { dist, fx, fz, headingOf, rel, clamp, ease } from './ch56_kit.js';
import { lighthouseRoom, TOWER } from './ch56_lighthouse.js';
import { textSign } from '../jobs/fx.js';
import { makeSong } from '../../audio/lib/songs.js';
import { choirBuffer } from './ch56_choir_sound.js';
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
const bench = () => { const b = SPOTS.bench; return { x: b.x - Math.cos(b.h) * 1.75, z: b.z - Math.sin(b.h) * 1.75, h: b.h }; };
const toSquare = () => ({ x: SPOTS.unload.x, z: SPOTS.unload.z, radius: 20, label: 'הכיכר' });

// ---------- m29.s2 — "בדיקה, אחת שתיים", ואז מסתובבים בקהל ----------
function m29Mingle(k) {
  const { s, st, E, N } = k;
  let phase = 'wait', cur = null, bg = false;
  // הרמקולים מחוברים — ושומעים אותם: נעימת חג שקטה בכיכר בזמן שמסתובבים (המלחין המקומי), נחלשת כשמדברים
  const A = () => E.api('audio');
  const music = () => { if (bg) return; try { bg = !!A().placeMusic('fest-bg', { spec: makeSong('simcha', 29, 150), volume: 0.3 }); } catch { bg = false; } };
  const vol = (v) => { if (bg) { try { A().musicVolume('fest-bg', v); } catch { /* */ } } };
  k.onDispose(() => { if (bg) { try { A().stopMusic('fest-bg'); } catch { /* */ } } });
  const list = [
    { id: 'zeev', name: 'זאב', line: 'm29.10' }, { id: 'shmuel', name: 'שמואל', line: 'm29.09' }, { id: 'yoni', name: 'יוני', line: 'm29.12' },
  ].map((q) => ({ ...q, done: false, at: SPOTS[q.id] }));
  const left = () => list.filter((q) => !q.done);
  const nearest = () => { const p = E.pos(); return left().sort((a, b) => dist(p, a.at) - dist(p, b.at))[0]; };
  const front = (q) => ({ x: q.at.x + fx(q.at.h) * 1.35, z: q.at.z + fz(q.at.h) * 1.35 });
  function talk(q) {
    cur = q; phase = 'talk'; vol(0.1);
    k.npc(q.id, q.at, { force: false, keep: true });
    const say = () => k.dialogue(lines(s, q.line), { then: () => {
      q.done = true; phase = 'walk'; cur = null; k.dirty(); vol(0.3);
      if (N) N.wave(q.id, true);
      k.after(1.6, () => { if (N && N.get(q.id)) N.wave(q.id, false); });
    } });
    if (q.id !== 'shmuel') { say(); return; }
    // שמואל: זיקוק ניסיון עולה מאחורי העירייה, ורק אז הוא אומר את השורה שלו
    k.lock(true); k.cinema(true);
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
          phase = 'test'; k.lock(true); k.cinema(true);
          if (N) N.talk('mordechai', true);
          k.cam({ ...eye(q.x + 5.2, 1.9, q.z - 2.2, q.x, 2.5, q.z + 0.5, 42), sec: 2.4, hold: true });
          k.note('מרדכי: "בדיקה… אחת, שתיים. שומעים אותי?"');
          k.after(2.3, () => { if (N) N.talk('mordechai', false); f.cheer(1, 2.6); k.sound('cheer'); k.note('הקהל: "שומעיייים!"'); k.cam({ ...eye(1925, 4.6, 1714, 1950, 0.6, 1722, 56), sec: 2.6, hold: true }); });
          k.after(4.8, () => { k.cam(null); k.cinema(false); k.lock(false); phase = 'walk'; k.dirty(); music(); });
        } else music();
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
// השיר: מנגינה מקורית, איטית וחגיגית, ואז גדלה. כאן הליווי הכלי (המלחין המקומי); הבנים שרים מעליו (ch56_choir_sound.js — אותם תווים, קצב ואקורדים)
const SONG = {
  len: 50, sfx: [], amb: [],
  cues: [
    { t0: 0, t1: 17.2, bpm: 84, ch: 'D A/C# Bm G D G A D', cb: 3, pad: 'str', padV: 0.6, bass: 'cello', arp: 'harp', arpR: 0.5, arpV: 0.35, v: 0.85, fadeIn: 0.4, mel: { i: 'flute', s: 'A4:1 D5:1 E5:1 F#5:2 E5:1 D5:1 F#5:1 A5:1 G5:3 F#5:1 E5:1 D5:1 B4:2 D5:1 C#5:1 E5:1 A4:1 D5:3', v: 0.34, loop: 1, dbl: 'str', dblV: 0.55 } },
    { t0: 17.2, t1: 47.2, bpm: 96, ch: 'D G A D Bm Em A D', cb: 4, pad: 'str', padV: 0.6, bass: 'bass', pulse: 'pizz', pulseR: 0.5, pulseV: 0.35, timp: 1, timpEvery: 2, startCym: 1, roll: 1.2, end: 'hit', v: 0.95, mel: { i: 'brass', s: 'D5:1 F#5:1 A5:2 B5:1 A5:1 G5:2 E5:1 G5:1 C#5:1 E5:1 D5:3 r:1 B4:1 D5:1 F#5:2 G5:1 F#5:1 E5:2 A5:1.5 G5:.5 E5:1 C#5:1 D5:4', v: 0.3, loop: 1, dbl: 'str', dblV: 0.6 } },
  ],
};
function m29Show(k) {
  const { s, st, E, N } = k;
  let phase = 'go', shot = null, song = false, end = false;
  const A = () => E.api('audio');
  const stopSong = () => { if (song) { song = false; try { A().stopMusic('fest-song'); A().stopMusic('fest-choir'); } catch { /* */ } } };
  const songVol = (v) => { if (song) { try { A().musicVolume('fest-song', v * 0.75); A().musicVolume('fest-choir', v); } catch { /* */ } } };
  const cut = (c, sec) => { if (shot) shot.stop(); shot = null; k.cam({ ...c, sec: sec || 4, hold: true }); };
  const move = (a, b, sec) => { if (shot) shot.stop(); shot = k.dolly(a, b, sec); };
  // צילום פנים: מרחק קדימה, הצידה, גובה המצלמה
  const face = (at, a, r, y, fov = 40) => { const b = at.y - SQ.y; return eye(at.x + fx(at.h) * a + Math.cos(at.h) * r, b + y, at.z + fz(at.h) * a + Math.sin(at.h) * r, at.x, b + 1.5, at.z, fov); };
  const over = () => k.dead || end;
  k.onDispose(stopSong);
  k.every(2, () => { if (phase === 'choir' || phase === 'fire') { k.alive(); try { A().stopMusic('skytower-show'); } catch { /* */ } } }); // ובלי המנגינה של מזרקות מגדל הרקיע מתחת לשיר // רצף ארוך בלי דיבור — שומר השליטה לא משחרר אותו

  function speech(f) {
    phase = 'speech'; k.cinema(true);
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
    if (!song) {
      try {
        song = !!A().placeMusic('fest-song', { spec: SONG, volume: 0.68 });
        // הקולות מתחילים יחד עם הליווי (placeMusic מתחיל 0.05 שנ' אחרי הקריאה). אין placeBuffer או שהחוצץ לא מוכן — נשאר הליווי
        const v = choirBuffer(); if (v && A().placeBuffer) song = !!A().placeBuffer('fest-choir', v, { volume: 0.9 }) || song;
      } catch { /* */ }
    }
    // המנצח: ידיים בתנועה (talk) והנפה של היד בתחילת כל משפט
    let up = false;
    const beat = () => { if (over()) return; if (N && N.get('mordechai')) { up = !up; N.talk('mordechai', true); N.wave('mordechai', up); } k.after(f.t - f.songT < 17 ? 1.071 : 1.25, beat); }; // חצי תיבה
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
    move(eye(1988, 3, 1729, 1902, 32, 1710, 66), eye(1981, 2.7, 1726, 1902, 34, 1710, 66), 4.6);
    // 2: הילדים בשורה הראשונה
    T(4.6, () => move(eye(1931.4, 1.5, 1707.5, 1937.5, 1.25, 1712.5, 44), eye(1931.4, 1.5, 1709.5, 1937.5, 1.25, 1714, 44), 2.7));
    // (לצילום מאחורי מנשה — זיקוקים מעל רחוב הספר, מאחורי הבמה כמו שרואים משם)
    T(6.6, () => [0, 1, 2, 3].forEach((i) => f.fw.launch({ x: 1904 + (i % 2) * 7, z: 1753 - i * 3, y: SQ.y + 25 + (i % 3) * 5, kind: ['ball', 'ring', 'ball', 'willow'][i], size: 0.36, rise: 0.8 + i * 0.45 })));
    // 3: מנשה על הספסל — קודם מעבר לכובעים, ואז הפנים שלו
    T(7.3, () => { if (N) N.lookAt('menashe', 1880, 60, 1700); cut(eye(b.x + 0.6, 1.6, b.z - 2.1, 1927, 4.6, 1719, 60)); });
    T(10, () => {
      const c = bs(0.7, 2.4, 1.35);
      cut({ ...c, lx: b.x, ly: SQ.y + 1.05, lz: b.z, fov: 40 });
// בלי הקלטה עדיין — כטקסט על המסך; ממשיך מעל הצילום של המפרץ
      if (N) { N.talk('menashe', true); k.after(3.4, () => { if (N.get('menashe')) N.talk('menashe', false); }); }
      songVol(0.5); k.after(5, () => songVol(0.9));
      k.note('מנשה: "כל החיים חיכיתי לראות את המפרץ ככה. ומחר — גם עם אור במגדלור."', { ms: 6500 });
      if (N) N.lookAt('menashe', 1880, 60, 1700);
    });
    // 4: המפרץ (מנשה ממשיך לדבר מעל התמונה), ואז המגדלור החשוך
    T(11.6, () => start(7.4, { sites: BAY, y: [90, 165], size: 2.6, rate: 1.7, finale: 5 }));
    T(13, () => move({ x: 905, y: 17, z: 1905, lx: 420, ly: 62, lz: 2010, fov: 52 }, { x: 885, y: 22, z: 1912, lx: 420, ly: 66, lz: 2005, fov: 50 }, 5.8));
    T(17, () => start(6.6, { sites: OFFSHORE, y: [90, 170], size: 2.5, rate: 1.6, finale: 5.6 }));
    T(18.8, () => move({ x: 452, y: 8, z: 2392, lx: 178, ly: 58, lz: 2060, fov: 46 }, { x: 436, y: 11, z: 2384, lx: 182, ly: 62, lz: 2060, fov: 44 }, 5.8));
    // 5: חזרה לכיכר — הסיום
    T(23.2, () => start(9.6, { sites: NEARBY, y: [SQ.y + 66, SQ.y + 116], size: 1.25, rate: 1.35, finale: 6 }));
    T(23.6, () => NEARBY.forEach((q, i) => f.fw.launch({ ...q, y: SQ.y + 74 + i * 12, kind: ['ring', 'ball', 'willow'][i], size: 1.25, rise: 0.8 + i * 0.25 })));
    T(24.6, () => { f.cheer(1, 9); k.sound('cheer'); move(eye(1999, 8, 1736, 1900, 33, 1708, 68), eye(1991, 11, 1732, 1900, 33, 1708, 68), 8.8); });
    T(34, () => finish(f));
  }
  function finish(f) {
    if (over()) return;
    end = true; phase = 'end';
    if (shot) shot.stop();
    k.cam(null); k.cinema(false); k.lock(false); f.cheer(0.8, 4);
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

// ==================== m28 — המגדלור ====================
const WS = { x: 1835, z: 3335, h: Math.PI }; // סדנת המכונאות: צפון "דרך הטרמינל", פתוחה אל הכביש
const PARK = { x: 214, z: 2050, heading: 4.84, label: 'המגדלור' };
const WORKS = { x: 760, z: 2040 };
let HELD = null; // הגלגל שהונח בשלב 1 — שלב 2 מחליף אותו בגלגל שלו

// הסדנה: סככה, מחרטה, שולחן, לוח שרטוט, מנורות — רשת אחת, ועוד נורות, שלט וכתם אור
function buildWorkshop(k) {
  const Y = k.ground(WS.x, WS.z), P = (r, f, y) => { const q = rel(WS, r, f); return { x: q.x, y: Y + y, z: q.z }; };
  const B = baker([{ ...P(-0.4, 0.9, 2.5), k: 2.4 }, { ...P(2.3, 0, 2.5), k: 1.5 }, { ...P(-2.6, 0, 2.5), k: 1.3 }]), L = baker([]);
  const b = (r, f, y, w, h, d, c, o) => { const q = P(r, f, y); B.box(q.x, q.y, q.z, w, h, d, c, o); };
  const ST = '#5a626c', GR = '#3f6b57';
  for (const r of [-3.6, 3.6]) for (const f of [-1.9, 2.3]) b(r, f, 1.5, 0.12, 3, 0.12, ST);
  for (let i = 0; i < 12; i++) b(-3.6 + i * 0.655, 0.2, 3.08 + (i % 2) * 0.03, 0.64, 0.05, 4.8, i % 2 ? '#7b8794' : '#6a7683');
  for (let i = 0; i < 11; i++) b(-3.4 + i * 0.68, -1.95, 1.5, 0.66, 3, 0.05, i % 2 ? '#707c88' : '#64707c');
  b(0, 0.2, 0.02, 7.4, 0.04, 4.6, '#5b5a56');
  // המחרטה: בסיס, ראש, צלחת, מגש שבבים, מחזיק סכין
  b(0, -0.75, 0.5, 2.6, 1.0, 0.7, GR); b(-0.05, -0.75, 1.25, 1.1, 0.9, 0.62, '#4a7a64'); b(0, 0.05, 0.42, 2.4, 0.1, 0.9, '#3b4148');
  { const q = P(0, -0.34, 1.25); B.cyl(q.x, q.y, q.z, 0.2, 0.3, '#9aa3ab', { rx: Math.PI / 2 }); }
  b(0.95, -0.1, 1.05, 0.26, 0.5, 0.5, '#59636d'); b(0.78, 0.1, 1.27, 0.34, 0.09, 0.09, '#c9ced3'); b(-0.8, -0.42, 1.45, 0.3, 0.3, 0.06, '#d8d2b0');
  // שולחן עבודה עם כלים, ארון, חביות, ומוטות פליז
  b(2.5, -1.2, 0.86, 1.8, 0.08, 0.8, '#7a5a3a'); for (const r of [1.7, 3.3]) b(r, -1.2, 0.42, 0.08, 0.84, 0.7, ST);
  for (let i = 0; i < 6; i++) b(1.8 + i * 0.27, -1.1, 0.94, 0.05, 0.05, 0.34, i % 2 ? '#c94f2f' : '#b9c0c6', { ry: i * 0.3 });
  b(2.5, -1.86, 1.75, 1.7, 1.0, 0.05, '#e9e2cb'); b(-2.9, -1.4, 0.95, 0.9, 1.9, 0.6, '#a8402f');
  for (let i = 0; i < 4; i++) b(-2.9, -1.08, 0.3 + i * 0.42, 0.8, 0.36, 0.03, '#8d3526');
  for (const [r, f, c] of [[-2.3, 1.5, '#2f5d8a'], [-3.0, 1.2, '#caa12d']]) { const q = P(r, f, 0.45); B.cyl(q.x, q.y, q.z, 0.29, 0.9, c); }
  for (let i = 0; i < 4; i++) { const q = P(3.2 - i * 0.1, 0.6 + i * 0.07, 1.0); B.cyl(q.x, q.y, q.z, 0.04, 2, '#b8892f', { rx: 0.2 }); }
  // עגלה נמוכה שעליה מונח הגלגל
  b(0, 1.45, 0.24, 1.3, 0.1, 0.8, '#8a5c33'); for (const r of [-0.5, 0.5]) for (const f of [1.18, 1.72]) { const q = P(r, f, 0.1); B.cyl(q.x, q.y, q.z, 0.1, 0.08, '#1d1f22', { rz: Math.PI / 2 }); }
  for (const [r, f] of [[-0.4, 0.9], [2.3, 0], [-2.6, 0]]) { const q = P(r, f, 2.72); L.box(q.x, q.y, q.z, 0.9, 0.06, 0.14, '#ffeccb', { glow: 1.5 }); B.box(q.x, q.y + 0.07, q.z, 1.0, 0.06, 0.2, '#2c3138'); }
  const g = new THREE.Group(), night = 0.52;
  const sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); sm.color.setScalar(night);
  const lm = new THREE.MeshBasicMaterial({ vertexColors: true });
  g.add(B.mesh(sm, 'ws'), L.mesh(lm, 'ws-lights'));
  // כתם אור על המדרכה
  { const pos = [], col = [], c = P(0, 1.6, 0.045), R = 6; for (let i = 0; i < 22; i++) { const a0 = (i / 22) * 6.2832, a1 = ((i + 1) / 22) * 6.2832; pos.push(c.x, c.y, c.z, c.x + Math.cos(a1) * R, c.y, c.z + Math.sin(a1) * R, c.x + Math.cos(a0) * R, c.y, c.z + Math.sin(a0) * R); col.push(0.2, 0.15, 0.085, 0, 0, 0, 0, 0, 0); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))); }
  g.traverse((o) => { if (o.geometry) o.userData.free = true; });
  const sign = textSign(['סדנת שדה התעופה', 'חרטות · גלגלי שיניים · תיקונים'], { w: 4.4, h: 0.86, bg: '#1f3d33', fg: '#ffe2a0' });
  { const q = P(0, 2.55, 3.62); sign.position.set(q.x, q.y, q.z); sign.rotation.y = Math.atan2(fx(WS.h), fz(WS.h)); g.add(sign); }
  k.add(g);
  return { P, Y };
}
// ניצוצות: 70 נקודות מהסכין החוצה ולמטה
function sparks(k, at) {
  const n = 70, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = [];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.055, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  m.frustumCulled = false; m.userData.free = true; k.add(m);
  for (let i = 0; i < n; i++) v.push({ t: Math.random() * 0.7, x: 0, y: 0, z: 0 });
  const S = { on: true };
  k.onFrame((dt) => {
    let live = 0;
    for (let i = 0; i < n; i++) {
      const q = v[i], j = i * 3; q.t += dt;
      if (q.t > 0.7) { if (!S.on) { col[j] = col[j + 1] = col[j + 2] = 0; continue; } q.t = Math.random() * 0.1; q.x = -0.4 - Math.random() * 2.2; q.y = 0.4 + Math.random() * 2.4; q.z = 0.6 + Math.random() * 1.8; }
      const a = q.t, f = 1 - a / 0.7; live++;
      pos[j] = at.x + q.x * a; pos[j + 1] = Math.max(at.g + 0.05, at.y + q.y * a - 4.9 * a * a); pos[j + 2] = at.z + q.z * a;
      col[j] = 2.2 * f; col[j + 1] = 1.25 * f * f + 0.15 * f; col[j + 2] = 0.5 * f * f * f;
    }
    m.visible = live > 0; geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  });
  return S;
}
// העבודות על הגשר: קונוסים, מחסומים, מגדל תאורה ופועלים עם פנסים. הנתיב הצפוני פתוח
function buildWorks(k) {
  const Y = k.ground(WORKS.x, WORKS.z), B = baker([{ x: 742, y: Y + 5, z: 2045, k: 3 }, { x: 782, y: Y + 5, z: 2045, k: 3 }]), L = baker([]);
  for (let x = 708; x <= 814; x += 5.3) { B.cyl(x, Y + 0.05, 2041.9, 0.24, 0.05, '#c9501c'); B.cyl(x, Y + 0.3, 2041.9, 0.12, 0.5, '#e8622a'); B.cyl(x, Y + 0.36, 2041.9, 0.125, 0.12, '#f4f1e8'); L.ball(x, Y + 0.62, 2041.9, 0.08, '#ff9a2e', 1.5); }
  for (const x of [705, 817]) { for (const z of [2042.9, 2046]) B.box(x, Y + 0.6, z, 0.08, 1.2, 0.08, '#d9d9d2'); for (let i = 0; i < 6; i++) B.box(x, Y + 1.0, 2042.8 + i * 0.6, 0.06, 0.3, 0.58, i % 2 ? '#e9e5da' : '#d2402c'); for (const z of [2042.9, 2046]) L.ball(x, Y + 1.32, z, 0.12, '#ffb02e', 1.6); }
  for (const x of [742, 782]) { B.box(x, Y + 0.5, 2046.6, 1.6, 0.9, 1.0, '#d9a227'); B.cyl(x, Y + 3, 2046.6, 0.06, 5, '#6b737c'); for (const s of [-0.45, 0.45]) { B.box(x + s, Y + 5.4, 2046.6, 0.8, 0.5, 0.12, '#30353b'); L.box(x + s, Y + 5.4, 2046.52, 0.7, 0.4, 0.04, '#fff6df', { glow: 1.7 }); } }
  for (let i = 0; i < 5; i++) B.box(728 + i * 1.2, Y + 0.12 + (i % 2) * 0.12, 2045.6, 1.1, 0.22, 2.2, '#77706a');
  const C = k.crowd(14), men = [[800, 2042.8, -1.57, 4], [775, 2044.4, 1.6, 0], [770.5, 2044, -1.6, 0], [748, 2044.2, 1.9, 0], [733, 2044, 1.4, 0], [715, 2042.8, 1.57, 4]];
  for (const [x, z, h, pose] of men) { const a = C.add({ x, z, h, y: k.ground(x, z), kind: 'man', pose }); if (!a) continue; Object.assign(a.L, { shirt: [0.95, 0.3, 0.03], pants: [0.03, 0.04, 0.07], flags: 2 | (x % 2 < 1 ? 8 : 0), acc: [0.9, 0.62, 0.05] }); const s = pose === 4 ? 1.95 : 0.85; L.ball(x + Math.cos(h) * 0.3 + fx(h) * 0.15, a.y + s, z + Math.sin(h) * 0.3 + fz(h) * 0.15, 0.11, pose === 4 ? '#ff5a2e' : '#ffdf9a', 1.7); }
  const g = new THREE.Group(), sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), lm = new THREE.MeshBasicMaterial({ vertexColors: true });
  g.add(B.mesh(sm, 'works'), L.mesh(lm, 'works-lights')); g.traverse((o) => { if (o.geometry) o.userData.free = true; });
  k.add(g);
  k.every(0.55, () => { lm.color.setScalar(lm.color.r > 0.8 ? 0.55 : 1.1); });
}
const darkNight = (E) => { const h = E.tod(); if (!(h >= 20 || h < 4.6)) E.setTimeOfDay('night'); };
// הולך עם יוסף ומחזיק את הצד השני של הגלגל: פנים אל פנים, צעד לפניו
function helpCarry(k, id) {
  if (!k.N || !k.N.get(id)) return;
  let last = null;
  k.N.follow(id, () => { const p = k.E.pos(), h = p.heading || 0, mv = last && Math.hypot(p.x - last.x, p.z - last.z) > 0.004; last = { x: p.x, z: p.z }; const x = p.x + fx(h) * 1.05, z = p.z + fz(h) * 1.05; return { x, z, heading: h + Math.PI, state: mv ? 'walk' : 'stand', speed: 1.1 }; });
}

// ---------- m28.s1 — החרט מסיים, מעמיסים בשניים, נסיעת לילה עדינה, ופנימה עם שבתאי ----------
function m28Gear(k) {
  const { st, E, N } = k;
  let ws = null, sp = null, spin = 0, speed = 9, made = null, works = false, L = null, carry = '', quiet = 0, far = false;
  // הנסיעה ארוכה (כ-3 דק'): אחרי 32 שנ' של שקט — הודעה קצרה מהצוות. האחרונה מחכה לאי
  const TEXTS = [
    ['shabtai', 'פיניתי מקום ליד המנגנון. הכננת מוכנה, והתה רותח.'],
    ['yoni', 'אני ער! תגיד לשבתאי שישאיר לי בורג אחד לסובב.'],
    ['shmuel', 'נוסע עם גלגל שיניים באמצע הלילה? לאט־לאט. גם גלגלים צריכים לישון.'],
    ['shuki', 'פעם ראשונה שאני אומר את זה: אל תמהר.'],
    ['rivi', 'אני רואה אותך במפה. הכביש פנוי עד המגדלור.'],
  ];
  const gear = () => st.rp && st.rp.list[0];
  const tray = () => ({ x: ws.P(0, 1.45, 0).x, y: ws.Y + 0.3, z: ws.P(0, 1.45, 0).z });
  const putGear = (y, q) => { const g = gear(); if (!g) return; g.group.position.set(q.x, y, q.z); g.group.rotation.set(0, 0, 0); };
  return {
    enter() {
      darkNight(E);
      st.drop = { ...PARK };
      const c = rel(WS, 0, 1.45); st.pick = { x: c.x, z: c.z, heading: 0 };
      if (gear() && gear().state === 'shop') gear().group.position.set(c.x, k.ground(c.x, c.z) + 0.3, c.z);
    },
    tick(dt) {
      const p = E.pos(), ph = st.phase, g = gear();
      if (!g) return undefined;
      const inShop = g.state === 'shop';
      if (!ws && inShop && dist(p, WS) < 190) {
        ws = buildWorkshop(k);
        const q = ws.P(0, 0.12, 0.64); putGear(q.y, q);
        const t = ws.P(0.62, 0.16, 1.3); sp = sparks(k, { ...t, g: ws.Y });
        const m = rel(WS, 1.5, 0.75); k.npc('fest_turner', { x: m.x, z: m.z, h: headingOf(q.x - m.x, q.z - m.z) }, { look: 'worker' });
        k.look('fest_turner', { x: q.x, y: ws.Y + 1.25, z: q.z });
      }
      if (ws && inShop && !made) { spin += dt * speed; if (g.spin) g.spin(spin); }
      if (ws && inShop && ph === 'pick' && !made && dist(p, rel(WS, 0, 2.6)) < 6 && !p.vid) {
        // השן האחרונה: הניצוצות נגמרים, הגלגל נעצר ויורד אל העגלה
        made = { t: 0 }; k.note('החרט: "רגע. עוד שן אחת…"');
      }
      if (made && !made.done) {
        made.t += dt;
        speed = 9 * clamp(1 - (made.t - 1.8) / 1.2, 0, 1); spin += dt * speed; if (g.spin) g.spin(spin);
        if (made.t > 1.9) sp.on = false;
        if (made.t > 3) { const a = ws.P(0, 0.12, 0.64), b = tray(), u = ease((made.t - 3) / 1.4); putGear(a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 0.12, { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }); }
        if (made.t > 4.5) { made.done = true; k.sound('clank'); k.look('fest_turner', { x: p.x, z: p.z }); k.note('החרט: "מוכן. הוא כבד — נרים ביחד."'); k.dirty(); }
        return 'hold';
      }
      // סוחבים בשניים
      if (g.state === 'carry' && ph === 'load' && carry !== 'turner') { carry = 'turner'; helpCarry(k, 'fest_turner'); }
      if (ph === 'drop' && carry === 'turner') { carry = 'done'; if (N && N.get('fest_turner')) { N.follow('fest_turner', null); N.wave('fest_turner', true); k.after(5, () => N.get('fest_turner') && N.wave('fest_turner', false)); } }
      if (ph === 'drop') {
        if (E.busy(k.M)) quiet = 0; else quiet += dt;
        if (!far && p.x < 640 && !E.busy(k.M)) { far = true; quiet = 0; k.say([{ char: 'shabtai', text: 'אני רואה פנסים על הגשר. זה אתה? הדלת פתוחה.' }], 'msg'); }
        else if (quiet > 32 && TEXTS.length && dist(p, TOWER) > 260) { quiet = 0; const [char, text] = TEXTS.shift(); k.say([{ char, text }], 'msg'); }
      }
      if (!works && (ph === 'drop' || ph === 'load') && dist(p, WORKS) < 230) { works = true; buildWorks(k); }
      if (!L && dist(p, TOWER) < 150 && !inShop) {
        L = lighthouseRoom(k); L.gear(false); L.lamp(true);
        st.spots = [{ x: L.A.gearFloor.x, y: L.F, z: L.A.gearFloor.z, h: L.A.mech.h }]; L.show(g.group);
        k.npc('shabtai', { x: L.A.outside.x + 0.6, z: L.A.outside.z + 1.7, h: Math.PI / 2 });
        if (N) N.wave('shabtai', true);
      }
      if (L && ph === 'place' && carry !== 'shabtai' && carry !== 'in') { carry = 'shabtai'; if (N) N.wave('shabtai', false); helpCarry(k, 'shabtai'); }
      if (L && carry === 'shabtai' && L.inside()) { carry = 'in'; if (N) N.follow('shabtai', null); k.npc('shabtai', L.rel(-1.85, 1.21), { keep: true }); }
      if (g.state === 'placed') { HELD = g; k.keep('shabtai'); }
      return undefined;
    },
    interact() { return st.phase === 'pick' && !!ws && !(made && made.done); }, // הגלגל עוד על המחרטה
    target() {
      const p = E.pos();
      if (st.phase === 'pick' && ws && !(made && made.done)) { const q = rel(WS, 0, 2.7); return dist(p, q) < 1.6 || made ? null : { x: q.x, z: q.z, radius: 1.2, label: 'החרט' }; }
      if (st.phase === 'place' && L) { const w = L.way(); if (w) return { x: w.x, z: w.z, radius: w.radius, label: w.label }; const q = st.spots[0]; return dist(p, q) <= 2 ? null : { x: L.A.standLift.x, z: L.A.standLift.z, radius: 1.2, label: 'המנגנון' }; }
      return undefined;
    },
    objective() {
      if (st.phase === 'pick' && ws && !(made && made.done)) return made ? 'החרט מסיים את השן האחרונה' : 'גש אל החרט';
      return undefined;
    },
  };
}

// פס היישור: סמן שנע הלוך ושוב, ואזור ירוק באמצע
function alignBar() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;bottom:20%;transform:translateX(-50%);z-index:32;width:300px;padding:9px 14px 12px;border-radius:12px;background:rgba(14,18,24,.82);border:1px solid rgba(255,255,255,.14);color:#f3f1ea;font:600 14px Rubik,Assistant,Heebo,Arial,sans-serif;text-align:center;direction:rtl;pointer-events:none';
  el.innerHTML = '<div style="margin-bottom:7px">F — כשהסימון באזור הירוק</div><div style="position:relative;height:14px;border-radius:7px;background:rgba(255,255,255,.14);direction:ltr"><i style="position:absolute;top:0;bottom:0;border-radius:7px;background:#3fbf6f"></i><b style="position:absolute;top:-4px;width:5px;height:22px;margin-left:-2px;border-radius:3px;background:#ffd23f"></b></div>';
  document.body.appendChild(el);
  const z = el.querySelector('i'), m = el.querySelector('b');
  return { set(x, w) { z.style.left = 50 - w * 50 + '%'; z.style.width = w * 100 + '%'; m.style.left = 50 + x * 50 + '%'; }, remove() { el.remove(); } };
}
// ---------- m28.s2 — כננת, יישור, סיבוב אחד ביד, הבהוב, ושיחה מול החלון ----------
function m28Fit(k) {
  const { s, st, E, N } = k;
  let phase = 'go', L = null, ropes = [], lift = null, turn = null, bar = null, t0 = 0, miss = 0, slide = 0, tick0 = 0, said = false, heard = false;
  const helper = () => ({ ...L.rel(-1.85, 1.21), y: L.F });
  // הגלגל הוא של החדר עצמו (L.gearAt): u — כמה עלה מהרצפה אל הכננת, sway — לצדדים, seat — נכנס אל הציר
  const V3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const place = (u, sway, seat) => {
    const f = L.A.gearFloor, h = L.A.hoist, m = L.A.gearSlot, z0 = f.z + (h.z - f.z) * ease(clamp(u * 1.25, 0, 1)), g = { x: f.x + (m.x - f.x) * u + sway, y: f.y + (m.y - f.y) * u, z: z0 + (m.z - z0) * seat, yaw: 0.5 * (1 - u) };
    L.gearAt(g);
    // השרשרת: מהוו שבתקרה אל שני צידי הגלגל
    ropes.forEach((r, i) => { const x = g.x + (i ? 0.2 : -0.2), y = g.y + 0.42; V3.set(h.x - x, h.y - y, h.z - g.z); const len = V3.length(); r.visible = u > 0.01 && seat < 0.6; r.position.set((h.x + x) / 2, (h.y + y) / 2, (h.z + g.z) / 2); r.scale.y = len; r.quaternion.setFromUnitVectors(UP, V3.multiplyScalar(1 / len)); });
  };
  function setup() {
    L = lighthouseRoom(k); L.gear(false); L.lamp(true);
    if (HELD) { try { HELD.group.visible = false; HELD.pulse = false; } catch { /* */ } HELD = null; }
    k.onDispose(() => L.gearAt(null));
    const m = new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.6, metalness: 0.5 }), geo = new THREE.CylinderGeometry(0.014, 0.014, 1, 6);
    ropes = [0, 1].map(() => { const r = new THREE.Mesh(geo, m); r.userData.free = true; k.add(r); return r; });
    place(0, 0, 0);
    k.npc('shabtai', helper(), { keep: false }); // לא בין המצלמה לגלגל
    k.look('shabtai', { x: L.A.mech.x, y: L.A.mech.y, z: L.A.mech.z });
    lift = k.holdF({ at: L.A.standLift, r: 2.6, sec: 4.2, label: 'הרם את הגלגל בכננת', pose: 'pull',
      onProgress: (u) => { place(u, Math.sin(u * 20) * 0.03 * u, 0); if (k.t - tick0 > 0.42) { tick0 = k.t; k.sound('clank'); } },
      onDone: () => { phase = 'align'; t0 = k.t; k.lock(true); k.cinema(true); k.cam({ ...L.shot('lift'), sec: 9, hold: true }); bar = alignBar(); k.note('שבתאי: "לאט… עכשיו רק ליישר מול הציר."'); } });
    phase = 'lift'; k.dirty();
  }
  const zone = () => Math.min(0.62, 0.26 + miss * 0.09);
  const sway = () => Math.sin((k.t - t0) * Math.max(1.3, 2.1 - miss * 0.2));
  function seat() { phase = 'seat'; slide = 0; if (bar) bar.remove(); bar = null; k.sound('clank'); k.dirty(); }
  function startTurn() {
    ropes.forEach((r) => { r.visible = false; }); L.gear(true); L.gearAt(null); L.angle(L.angleNow()); const a0 = L.angleNow();
    try { k.P.teleport(L.A.standYosef.x, L.A.standYosef.z, L.A.standYosef.h); } catch { /* */ }
    k.sound('clank'); k.lock(false); k.cinema(false); k.cam(null);
    phase = 'turn';
    turn = k.holdF({ at: L.A.standYosef, r: 2.6, sec: 5, label: 'סובב סיבוב אחד ביד', pose: 'work',
      onProgress: (u) => { if (!said) { said = true; k.say(lines(s, 'm28.06'), 'scene', () => { heard = true; }); } L.angle(a0 + ease(u) * Math.PI * 2); if (k.t - tick0 > 0.5) { tick0 = k.t; k.sound('clank'); } },
      onDone: () => { phase = 'listen'; t0 = k.t; L.spin(0.7); k.lock(true); k.cinema(true); k.cam({ ...L.shot('mech'), sec: 6, hold: true }); } });
    k.dirty();
  }
  function flash() {
    phase = 'flash'; t0 = k.t; darkNight(E);
    E.setFlag('lighthouse_test', true); k.sound('stunt');
    // מהמים: המגדלור מהבהב פעם אחת מעל המפרץ החשוך
    k.cam({ x: 452, y: 9, z: 2392, lx: 202, ly: 37, lz: 2054, fov: 15, sec: 6, hold: true });
    k.after(4.6, talk);
  }
  function talk() {
    phase = 'talk'; k.dirty();
    const y = L.A.standWindow, a = L.A.window, h = y.h, sx = Math.cos(h), sz = Math.sin(h);
    try { k.P.teleport(y.x - sx * 0.45, y.z - sz * 0.45, h); } catch { /* */ }
    k.npc('shabtai', { x: y.x + sx * 0.6, y: L.F, z: y.z + sz * 0.6, h: h - 0.5 }, { keep: true });
    const w = L.shot('window');
    // הפנים: מהצד של החלון, בתוך החדר
    const near = (o, side) => { const X = (r, f) => [y.x + sx * r + fx(h) * f, y.z + sz * r + fz(h) * f]; const [cx, cz] = X(side * 1.5, -0.55), [lx, lz] = X(o, 0); return { x: cx, y: L.F + 1.72, z: cz, lx, ly: L.F + 1.52, lz, fov: 40 }; };
    const face = (id) => { if (!N) return; if (id === 'm28.09') N.lookAt('shabtai', y.x - sx * 0.45, L.F + 1.6, y.z - sz * 0.45); else N.lookAt('shabtai', a.x, L.F + 1.6, a.z); };
    const end = () => { k.cam(null); k.cinema(false); k.lock(false); k.after(0.4, () => { phase = 'out'; }); };
    // "נדליק?" — והתשובה בלי הקלטה: שבתאי פונה אליו, וטקסט על המסך
    k.dialogue(lines(s, 'm28.07'), { holdCam: true, lock: false, shots: { 'm28.07': w }, onLine: face, then: () => {
      if (N) { face('m28.09'); N.talk('shabtai', true); }
      k.cam({ ...near(0.6, -1), sec: 4, hold: true });
      k.note('שבתאי: "לא עכשיו. אחרי המירוץ."', { ms: 3600 });
      k.after(3.2, () => { if (N) N.talk('shabtai', false); k.dialogue(lines(s, 'm28.09', 'm28.10'), { holdCam: true, lock: false, shots: { 'm28.09': 'hold', 'm28.10': near(-0.45, 1) }, onLine: face, then: end }); });
    } });
  }
  k.onDispose(() => { if (bar) bar.remove(); });
  return {
    enter() { darkNight(E); },
    tick(dt) {
      const p = E.pos();
      if (phase === 'out') return 'done';
      st.req = phase === 'go' ? null : phase === 'lift' && dist(p, TOWER) < 40 ? { foot: true } : null;
      if (phase === 'go') { if (dist(p, TOWER) < 60) setup(); return 'hold'; }
      if (phase === 'lift' && !lift.k && L.inside()) place(0, 0, 0); // הרצפה המדויקת ידועה רק בפנים
      if (phase === 'align') { const x = sway(); place(1, x * 0.34, 0); if (bar) bar.set(x, zone()); if (k.t - (k._al || 0) > 4) { k._al = k.t; k.alive(); } }
      if (phase === 'seat') { slide = Math.min(1, slide + dt / 0.8); place(1, 0, ease(slide)); if (slide >= 1) startTurn(); }
      if (phase === 'listen' && k.t - t0 > 1.2 && (heard || k.t - t0 > 9)) flash();
      return 'hold';
    },
    interact() {
      if (phase === 'lift') return lift.press();
      if (phase === 'turn') return turn.press();
      if (phase === 'align') {
        if (k.t - t0 < 0.5) return true;
        if (Math.abs(sway()) <= zone()) seat();
        else { miss++; k.sound('clank'); k.note(miss === 1 ? 'שבתאי: "כמעט. עוד פעם."' : 'שבתאי: "חכה שהוא יבוא אליך."'); }
        return true;
      }
      return phase === 'seat';
    },
    target() {
      const p = E.pos();
      if (phase === 'go') return { x: PARK.x, z: PARK.z, radius: 15, label: 'המגדלור' };
      if (phase !== 'lift' && phase !== 'turn') return null;
      const w = L.way(); if (w) return { x: w.x, z: w.z, radius: w.radius, label: w.label };
      const q = phase === 'lift' ? L.A.standLift : L.A.standYosef; return dist(p, q) <= (phase === 'lift' ? 1.6 : 2.4) ? null : { x: q.x, z: q.z, radius: 1, label: 'הכננת' };
    },
    objective() {
      const h = phase === 'lift' ? lift : phase === 'turn' ? turn : null;
      if (h) return h.objective() || 'גש אל המנגנון';
      if (phase === 'align') return 'F — יישר את הגלגל כשהוא מול הציר';
      if (phase === 'seat') return 'הגלגל נכנס למקום';
      if (phase === 'listen' || phase === 'flash') return 'המנגנון עובד';
      return phase === 'talk' ? 'מדברים עם שבתאי' : undefined;
    },
  };
}

export const STAGES = { m28_gear: m28Gear, m28_fit: m28Fit, m29_speakers: m29Speakers, m29_mingle: m29Mingle, m29_show: m29Show };

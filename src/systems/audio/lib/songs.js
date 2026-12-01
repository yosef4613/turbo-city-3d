/* ===== src/systems/audio/lib/songs.js — עותק של quarry/audio/songs.js (בלי שינויים). ===== */
/* ===== quarry/audio/songs.js — שירים לרדיו מהמלחין (טורבו סיטי 3D, סבב 1; חדש) =====
   PLAN סעיף 11: 3 תחנות — "קול טורבו" (נהיגה קצבית), "קלאסי" (תזמורת), "שמחה" (כלייזמר וחסידי כלי: קלרינט, כינור, "אקורדיון").
   makeSong(style, seed, len) → spec של createComposer (composer.js): רצף של קטעים (cues) עם אקורדים, בס, ליווי, תופים ומנגינה —
   הכול נגזר מה-seed (דטרמיניסטי), כל שיר אחר, ואינסופי: seed חדש לכל שיר. JINGLE — הג׳ינגל של "קול טורבו" (כ-3 שנ׳).
   הכלים שבמלחין: אין אקורדיון וכינור נפרדים — הכינור = str בגובה, והאקורדיון = clar + str צמודים (dbl). ===== */

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223 >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296 } }
const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];

/** מנגינה: הליכה על הסולם (מדרגות קטנות, קפיצה לפעמים), משפט של 2 מקצבים שחוזר עם שינוי — כמו שיר אמיתי */
function tune(R, root, scale, bars, opt) {
  const sc = []; for (let o = -1; o <= 2; o++) for (const s of scale) sc.push(root + o * 12 + s);
  let i = sc.indexOf(root + 12 + scale[0]); if (i < 0) i = Math.floor(sc.length / 2);
  const RH = opt.rh || [[1, 1, 1, 1], [.5, .5, 1, 1, 1], [1, .5, .5, 2], [1.5, .5, 1, 1], [2, 1, 1], [.5, .5, .5, .5, 1, 1]];
  const phrase = () => { const out = []; for (let b = 0; b < 2; b++) for (const d of pick(R, RH)) { const st = R() < .15 ? pick(R, [-3, 3, 4, -4]) : pick(R, [-1, 1, 1, -1, 0, 2, -2]); i = Math.max(4, Math.min(sc.length - 5, i + st)); out.push(R() < .07 ? 'r:' + d : nameOf(sc[i]) + ':' + d) } return out };
  const A = phrase(), B = phrase(), A2 = A.slice(0, -2).concat(phrase().slice(-2));
  const seq = []; while (seq.length < bars * 3) seq.push(...A, ...B, ...A2, ...B.slice(0, -1), nameOf(root + 12) + ':' + 2);
  return seq.join(' ');
}

export const STATIONS = {
  turbo: { he: 'קול טורבו', host: 'mordechai', desc: 'מוזיקת נהיגה קצבית (כלית), עם השדרן מרדכי' },
  classic: { he: 'קלאסי', host: null, desc: 'תזמורת — המלחין של המשחק הקודם' },
  simcha: { he: 'שמחה', host: null, desc: 'כלייזמר וחסידי כלי: קלרינט, כינור, "אקורדיון"' }
};

/** makeSong('turbo'|'classic'|'simcha', seed, len=90) → { cues, sfx:[], amb:[], len, title } */
export function makeSong(style, seed, len) {
  const R = rng(seed || 1); len = len || 90; const cues = []; let t = 0;
  if (style === 'classic') {
    const keys = [[62, 'D', [0, 2, 4, 5, 7, 9, 11], ['D A Bm G', 'D G A D', 'G D/F# Em A']], [57, 'Am', [0, 2, 3, 5, 7, 8, 10], ['Am F C G', 'Dm Am E Am', 'F G Am Am']], [67, 'G', [0, 2, 4, 5, 7, 9, 11], ['G Em C D', 'C D G G', 'Em C D G']]];
    const [root, , scale, progs] = pick(R, keys), bpm = 76 + Math.floor(R() * 20);
    const parts = [{ pad: 'str', padV: .5, arp: 'harp', arpR: .5, arpV: .4, mel: 'flute', v: .75 }, { pad: 'str', padV: .45, bass: 'cello', pulse: 'pizz', pulseR: .5, pulseV: .45, mel: 'oboe', v: .8, timp: 1, timpEvery: 2 },
      { pad: 'str', padV: .55, bass: 'bass', arp: 'celesta', arpR: .5, arpV: .35, mel: 'horn', dbl: 'str', v: .85, startCym: 1 }, { pad: 'str', padV: .5, bass: 'cello', arp: 'piano', arpR: .5, arpV: .4, mel: 'clar', v: .75 }];
    while (t < len - 2) { const p = pick(R, parts), d = Math.min(len - t, 14 + Math.floor(R() * 10)), ch = pick(R, progs);
      cues.push(Object.assign({ t0: t, t1: t + d, bpm, ch, cb: 4 }, p, { mel: { i: p.mel, s: tune(R, root, scale, 8, {}), v: .6, loop: 1, dbl: p.dbl, dblV: .35 }, end: t + d >= len - 2 ? 'swell' : undefined, fadeIn: t === 0 ? 1.5 : 0 }));
      t += d }
    return { cues, sfx: [], amb: [], len, title: 'קלאסי #' + (seed >>> 0) % 1000 };
  }
  if (style === 'simcha') {
    // פריגיש על D: D Eb F# G A Bb C — האקורדים D, Gm, Cm, D
    const root = 62, scale = [0, 1, 4, 5, 7, 8, 10], bpm = 118 + Math.floor(R() * 22), progs = ['D Gm D D', 'D Cm D Gm', 'Gm D Cm D', 'D D Gm D'];
    while (t < len - 2) { const d = Math.min(len - t, 12 + Math.floor(R() * 8)), slow = R() < .18 && t > 0;
      cues.push({ t0: t, t1: t + d, bpm: slow ? 72 : bpm, ch: pick(R, progs), cb: 4, bass: slow ? 'cello' : 'walk', bassLo: 38, pulse: slow ? null : 'piano', pulseR: .5, pulseV: .35, pulseLo: 55,
        pad: slow ? 'str' : null, padV: .4, drums: slow ? null : 'groove', v: .8,
        mel: { i: 'clar', s: tune(R, root, scale, 8, { rh: [[.5, .5, .5, .5, 1, 1], [1, .5, .5, 1, 1], [.5, .5, 1, .5, .5, 1], [2, 1, 1]] }), v: .65, loop: 1, dbl: 'str', dblO: 1, dblV: .3 },
        mel2: R() < .5 ? { i: 'str', s: tune(R, root - 12, scale, 4, {}), v: .3, loop: 1 } : null, fadeIn: t === 0 ? .8 : 0, end: t + d >= len - 2 ? 'hit' : undefined });
      t += d }
    return { cues, sfx: [], amb: [], len, title: 'שמחה #' + (seed >>> 0) % 1000 };
  }
  // turbo: נהיגה — בס הולך / פולס, תופים 'groove', מנגינה בכלי נשיפה או קלרינט
  const keys = [[64, [0, 2, 3, 5, 7, 8, 10], ['Em C G D', 'Em Em C D', 'Am Em C D']], [69, [0, 2, 3, 5, 7, 8, 10], ['Am F C G', 'Am G F E', 'F G Am Am']], [62, [0, 2, 4, 5, 7, 9, 11], ['D A Bm G', 'G A D D']]];
  const [root, scale, progs] = pick(R, keys), bpm = 112 + Math.floor(R() * 16);
  while (t < len - 2) { const d = Math.min(len - t, 10 + Math.floor(R() * 8)), brk = R() < .2 && t > 0;
    cues.push({ t0: t, t1: t + d, bpm, ch: pick(R, progs), cb: 4, bass: brk ? 'timp' : 'bass', bassLo: 36, pulse: 'str', pulseR: brk ? 1 : .25, pulseV: .35, pulseLo: 52, pulseOct: 1,
      drums: brk ? 'build' : 'groove', v: .85, mel: { i: pick(R, ['brass', 'clar', 'flute']), s: tune(R, root, scale, 8, {}), v: .55, loop: 1 }, arp: brk ? null : 'harp', arpR: .5, arpV: .25,
      startCym: t > 0 && !brk ? 1 : 0, fadeIn: t === 0 ? .6 : 0, roll: brk ? 1.5 : 0, end: t + d >= len - 2 ? 'hit' : undefined });
    t += d }
  return { cues, sfx: [], amb: [], len, title: 'קול טורבו #' + (seed >>> 0) % 1000 };
}

/** הג׳ינגל של "קול טורבו" (כ-3 שנ׳): סטאב של כלי נשיפה עולה, מצלתיים, ופעמון */
export const JINGLE = { len: 3.4, cues: [{ t0: 0, t1: 3, bpm: 120, ch: 'C G/B Am F:2', cb: 1, pad: 'str', padV: .5, bass: 'bass', v: .9, startCym: 1, end: 'hit',
  mel: { i: 'brass', s: 'C5:.5 E5:.5 G5:.5 C6:1.5', v: .8, dbl: 'str', dblV: .4 } }], notes: [[2.2, 'bell', 'C6', 1.2, .6], [2.2, 'glock', 'G6', .8, .5]] };

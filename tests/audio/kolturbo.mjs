#!/usr/bin/env node
// בדיקת "קול טורבו" כתחנת פודקאסטים (audio/kolturbo.js, seq.js) והשיחות בתחנות היוטיוב (audio/talks.js) — r8, בקשת הבעלים.
// בלי רשת אמיתית — אף פעם לא פונים ליוטיוב.
// 1) בלי דפדפן — kolturbo.js עם flash.js ו-host.js האמיתיים, קולות מדומים, זמן מדומה:
//    סבב בלי חזרות עד שכל 16 הפודקאסטים נשמעו; שיר מיוטיוב כל 2–3 מעברים בין פודקאסטים, עם הקדמה של מרדכי; פינות; מרדכי לפני רוב הפודקאסטים;
//    משקל: מרדכי ×2, ו-weight מהנתונים; שמירה וטעינה (localStorage מדומה + save/load) — המשך מאותה נקודה; שיר חסום → מיד לפודקאסט הבא,
//    בלי הודעה; כולם חסומים — בלי שירים; יוטיוב לא עולה — 10 דק׳ בלי שירים; רק מה שמוקלט (בלי — "קול טורבו" הישנה);
//    מבזק דחוף באמצע פודקאסט — נעצר, "סליחה על ההפרעה" / "רגע אחד", החדשות, "תודה שהקשבתם", וממשיך מאותה נקודה; לא דחוף — בהפסקה;
//    אף פעם שני קולות ברדיו יחד; זמן השידור — מרדכי נשמע יותר מכל דמות אחרת (ההערכה מודפסת).
// 2) ?test&kt=1&rec=all&ktfast=10 (בשקט, כל השורות "מוקלטות"): פודקאסט אחרי פתיחה של מרדכי, "עכשיו" באפליקציית הרדיו ורשימת הפודקאסטים,
//    שיר מיוטיוב (נגן שקט) עם הקדמה, "דלג" → הפודקאסט הבא, מבזק דחוף באמצע פודקאסט (עצירה, שורות, המשך), שמירה וטעינה של הסבב.
// 3) ?test&kt=1 (רק ההקלטות האמיתיות): מה שמוקלט לפי QUEUE_shows.json זמין ומתנגן; השאר "בקרוב".
// 4) ?test&kt=1&yt=1&rec=all + IFrame API מדומה: שיר חסום בקול טורבו — מיד לפודקאסט, בלי הודעה, ונזכר; "רדיו לולי" — שמואל מארח
//    ("האורח של לולי") בין שירים, השיר הבא מחכה ("שיחה באולפן"); "פרחי שמיים" — "מאחורי השירים".
// שימוש: node tests/audio/kolturbo.mjs [--no-build] [--headed] [--only=1,2]   (TC3D_DIST — תיקיית בנייה אחרת)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'kolturbo'));
const argv = process.argv.slice(2);
const ONLY = (argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf-8'));
const SH = J('data/radio/shows.json'), SONGS = J('data/radio/kolturbo_songs.json'), MD = J('data/radio/mordechai.json'), FLJ = J('data/radio/flash.json');
const CHJ = J('data/story/characters.json'), LOL = J('data/radio/lollie.json');
const readTime = (t) => 0.9 + String(t || '').length * 0.06;          // כמו voices.js
const LT = new Map();                                                 // מפתח → טקסט (מרדכי, המבזק)
for (const c of MD.categories) for (const l of c.lines) LT.set(l.id, l.text);
for (const k of ['breakin', 'back']) for (const id of FLJ[k] || []) if (!LT.has(id)) LT.set(id, id);
const CATOF = new Map(); for (const c of MD.categories) for (const l of c.lines) CATOF.set(l.id, c.id);
const MUSICY = new Set([...LT].filter(([, t]) => /שיר|מוזיק|מנגינ|תווים|ניגון|להקה|תקליט|פזמון/.test(t)).map(([k]) => k));
const CH = new Map(CHJ.characters.map((c) => [c.id, c.short || c.name]));
/* מי מדבר בכל קטע (לפי אורך הטקסט של כל דובר) — לזמן השידור */
const SHARE = new Map();
const textOfSeg = (s) => (s.text ? s.text : (s.turns || []).map((t) => t.text).join(' '));
for (const list of ['podcasts', 'segments', 'talks', 'news', 'ads', 'lollieTalks', 'choirTalks']) {
  for (const x of SH[list] || []) for (const s of x.segments || [x]) {
    const m = {};
    if (s.turns && s.turns.length) for (const t of s.turns) m[t.char] = (m[t.char] || 0) + t.text.length;
    else m[list === 'news' ? 'mordechai' : (s.speakers && s.speakers[0]) || 'narrator'] = 1;
    const tot = Object.values(m).reduce((a, b) => a + b, 0) || 1;
    for (const k of Object.keys(m)) m[k] /= tot;
    SHARE.set(s.key, m);
    LT.set(s.key, textOfSeg(s));
  }
}
const SECS = (d) => { const m = /^(\d+):(\d\d)$/.exec(String(d || '')); return m ? +m[1] * 60 + +m[2] : 240; };

/* ===================================================== 1) בלי דפדפן ===================================================== */
const { createKolTurbo, SONG_INTRO, KT_BREAKIN, KT_BACK } = await import('../../src/systems/audio/kolturbo.js');
const { createFlash } = await import('../../src/systems/audio/flash.js');
const { createHost } = await import('../../src/systems/audio/host.js');
const { createYtTalks } = await import('../../src/systems/audio/talks.js');

function mkSim(opt = {}) {
  const W = { t: 0, L: true, n: 0, cur: null, said: [], ev: [], over: 0, fast: opt.fast || 1, block: new Set(opt.block || []), ytDown: !!opt.ytDown,
    memoB: new Set(opt.memoBlocked || []), dueQ: [], store: opt.store || new Map(), air: {}, songs: [], realSong: !!opt.realSong };
  const host = createHost(MD);
  function say(q) {
    if (W.cur) W.over++;                                               // שני קולות ברדיו יחד — אסור
    const id = 'v' + (++W.n);
    const dur = q.duration > 0 ? q.duration : readTime(q.text || LT.get(q.lineId) || '');
    W.cur = { id, q, dur, left: dur, started: false };
    W.said.push({ id, t: W.t, key: q.lineId, char: q.char, dur, off: q.offset || 0, kind: q.kind || (q.host ? 'host' : q.show ? 'show' : '') });
    return id;
  }
  function endVoice(id) { if (!W.cur || W.cur.id !== id) return; W.cur = null; W.kt.voiceEnd(id); W.F.voiceEnd(id); }
  const memo = { blocked: (id) => W.memoB.has(id), good: () => false };
  function fakeChoir(song, intro, hooks) {
    const c = { on: false, song, intro, hooks, held: false, el: 0, playing: false, phase: 'wait',
      start() {
        c.on = true; W.songs.push({ id: song.id, t: W.t, intro: intro && intro.key });
        if (W.ytDown) { c.phase = 'fail'; hooks.emit('radio:ticker', { kind: 'error', text: 'השיר לא נטען' }); return; }
        if (W.block.has(song.id)) { W.memoB.add(song.id); hooks.blocked(); hooks.emit('radio:ticker', { kind: 'error', text: 'השיר לא נטען' }); }
      },
      stop() { c.on = false; }, hold(on) { c.held = !!on; }, canHold: () => c.on && c.playing && !c.held, info: () => ({ phase: c.phase }),
    };
    return c;
  }
  W.F = createFlash({
    now: () => W.t, station: () => 'kol_turbo', kind: () => (W.kt.owns() ? 'yt' : null), ready: () => W.kt.canHold(), listening: () => W.L, busy: () => false,
    lines: () => W.kt.flashLines() || { breakin: FLJ.breakin, back: FLJ.back }, recorded: () => true,
    newsLine: (cat) => host.pick(cat), edition: () => null, buffer: () => Promise.resolve(null),
    say: (q) => say({ lineId: q.lineId, text: q.text, char: q.char || 'mordechai', kind: q.ad ? 'ad' : 'flash' }),
    stopVoice: (id) => endVoice(id), hold: (on, why) => W.kt.hold(on, why), emit: (t, p) => W.ev.push({ t: W.t, type: t, p, ph: W.kt.state().phase }),
    adLong: () => { const a = SH.ads[(W.n * 7) % SH.ads.length]; return { id: a.id, key: a.key, text: LT.get(a.key), title: 'פרסומת', buf: { duration: readTime(LT.get(a.key)) } }; },
    adShort: () => host.draw('ads'),
  });
  W.kt = createKolTurbo({
    storage: { get: (k) => (W.store.has(k) ? JSON.parse(W.store.get(k)) : null), set: (k, v) => W.store.set(k, JSON.stringify(v)) },
    listening: () => W.L, audio: () => !!W.audioOn, canPlay: () => true, now: () => W.t, rec: opt.rec || (() => true),
    buffer: () => Promise.resolve(null), say, stopVoice: (id) => endVoice(id), busy: () => false, chapter: () => (opt.chapter ?? 6),
    draw: (cat, okk) => host.draw(cat, okk), musicy: (k) => MUSICY.has(k), tod: () => 12, weather: () => 'clear',
    takeDue: () => W.dueQ.shift() || null, atBreak: () => W.F.atBreak(), flash: () => W.F.state(), memo,
    makeChoir: fakeChoir, charName: (id) => CH.get(id) || '', est: (p) => readTime(p.text) / W.fast,
    emit: (t, p) => W.ev.push({ t: W.t, type: t, p }), sync: () => {},
  });
  W.kt.setData(opt.shows || SH, opt.songs || SONGS);
  const credit = (who, dt) => { W.air[who] = (W.air[who] || 0) + dt; };
  W.step = (dt) => {
    W.t += dt;
    if (W.cur) {
      if (!W.cur.started) { W.cur.started = true; W.kt.voiceStart(W.cur.id, W.cur.dur); W.F.voiceStart(W.cur.id, W.cur.dur); }
      else {
        const k = W.cur.q.lineId || '', sh = SHARE.get(k);
        if (sh) for (const [c, f] of Object.entries(sh)) credit(c, dt * f); else credit(/^radio\.(lollie|choir)\./.test(k) ? 'shmuel' : 'mordechai', dt);
        W.cur.left -= dt; if (W.cur.left <= 0) endVoice(W.cur.id);
      }
    }
    const c = W.kt.choir();
    if (c && c.on && c.phase === 'wait' && !W.block.has(c.song.id) && !c.held && W.L) {
      c.el += dt;
      const lead = c.intro ? 1 + readTime(LT.get(c.intro.key)) : 1;
      if (!c.playing && c.el >= lead) { if (c.intro) credit('mordechai', lead - 1); c.playing = true; c.hooks.emit('radio:nowplaying', { station: 'kol_turbo', title: c.song.title, kind: 'song' }); }
      else if (c.playing) { credit('song', dt); if (c.el >= lead + (W.realSong ? SECS(c.song.duration) : 60)) c.hooks.onBreak(); }
    }
    W.F.tick(); W.kt.tick(W.L ? dt : 0);
  };
  W.run = async (sec, until, dt = 0.5) => {
    for (let i = 0; i < sec / dt; i++) { W.step(dt); await null; await null; if (until && until(W)) return true; }
    return false;
  };
  W.items = () => W.ev.filter((e) => e.type === 'radio:nowplaying').map((e) => ({ t: e.t, kind: e.p.kind, show: e.p.show || null, title: e.p.title }));
  W.st = () => W.kt.state();
  return W;
}

if (want(1)) {
  /* --- הסבב: כל 16 הפודקאסטים בלי חזרות, ואז סבב חדש --- */
  const NP = SH.podcasts.length;
  const A = mkSim({ fast: 2 });
  await A.run(5 * 3600, (W) => W.st().played >= NP + 2);
  const pods = A.items().filter((x) => x.kind === 'podcast').map((x) => x.show);
  const first = pods.slice(0, NP);
  ok(`סבב: ${NP} הפודקאסטים הראשונים — כולם שונים, כל הפודקאסטים`, new Set(first).size === NP && SH.podcasts.every((p) => first.includes(p.id)), first.length + ' · ' + new Set(first).size);
  ok('סבב חדש: לא מתחיל באותו פודקאסט שבו הקודם נגמר', pods.length >= NP + 1 && pods[NP] !== pods[NP - 1], `${pods[NP - 1]} → ${pods[NP]}`);
  ok('לא באותו סבב פעמיים (גם בסבב השני)', new Set(pods.slice(NP)).size === pods.slice(NP).length, pods.slice(NP).join(','));
  // שירים בין פודקאסטים: כל 2–3 מעברים
  const seq = A.items().filter((x) => ['podcast', 'song', 'segment'].includes(x.kind));
  const songIdx = seq.map((x, i) => (x.kind === 'song' ? i : -1)).filter((i) => i >= 0);
  const podsBetween = songIdx.slice(1).map((s, i) => seq.slice(songIdx[i] + 1, s).filter((x) => x.kind === 'podcast').length);
  ok('שיר מיוטיוב בין פודקאסטים — כל 2–3 מעברים', songIdx.length >= 5 && podsBetween.every((n) => n === 2 || n === 3), `${songIdx.length} שירים · פודקאסטים ביניהם: ${podsBetween.join(',')}`);
  ok('אף פעם שני שירים / פינה ושיר ברצף — תמיד פודקאסט ביניהם', seq.every((x, i) => i === 0 || x.kind === 'podcast' || seq[i - 1].kind === 'podcast'));
  const segs = seq.filter((x) => x.kind === 'segment');
  const segIdx = seq.map((x, i) => (x.kind === 'segment' ? i : -1)).filter((i) => i >= 0);
  const podsBetweenSeg = segIdx.slice(1).map((s, i) => seq.slice(segIdx[i] + 1, s).filter((x) => x.kind === 'podcast').length);
  ok('פינות ("ריבי מסדרת…" / "הפינה של שמואל") — מדי פעם, כל 3–5 פודקאסטים', segs.length >= 3 && podsBetweenSeg.every((n) => n >= 3 && n <= 5), `${segs.length} פינות · ${podsBetweenSeg.join(',')}`);
  ok('פינות: גם של ריבי וגם של שמואל, בלי חזרה עד שכולן נשמעו', segs.some((s) => /rivi/.test(s.show)) && segs.some((s) => /shmuel/.test(s.show)) && new Set(segs.slice(0, 12).map((s) => s.show)).size === Math.min(12, segs.length), segs.map((s) => s.show).join(','));
  const songStarts = A.songs;
  ok('לפני כל שיר — הקדמה של מרדכי (שורת "השיר הבא" מוקלטת)', songStarts.length >= 5 && songStarts.every((s) => SONG_INTRO.includes(s.intro)), songStarts.map((s) => s.intro).slice(0, 4).join(','));
  const nOpen = SONGS.songs.filter((s) => s.nfOpen).length;
  ok('השירים — מהרשימה (בני פרידמן / שמחה פרידמן / אבי אילסון), בלי אותו שיר פעמיים ברצף', songStarts.every((s, i) => SONGS.songs.some((x) => x.id === s.id) && (i === 0 || s.id !== songStarts[i - 1].id)), `${nOpen} פתוחים מתוך ${SONGS.songs.length}`);
  // מרדכי לפני פודקאסטים
  const said = A.said;
  const podStarts = said.filter((s, i) => s.kind === 'show' && /^shows\.pod\./.test(s.key) && /\.1$/.test(s.key) && !(said[i - 1] && said[i - 1].key && said[i - 1].key.split('.').slice(0, 3).join('.') === s.key.split('.').slice(0, 3).join('.')));
  const withLine = podStarts.filter((s) => { const i = said.indexOf(s); return i > 0 && said[i - 1].kind === 'host'; });
  ok('מרדכי מגשר: שורה מוקלטת שלו לפני רוב הפודקאסטים', withLine.length / Math.max(1, podStarts.length) >= 0.6, `${withLine.length}/${podStarts.length}`);
  const hostKeys = said.filter((s) => s.kind === 'host').map((s) => s.key);
  ok('השורות של מרדכי — רק מ-mordechai.json, ולפני פודקאסט בלי "השיר הבא"', hostKeys.every((k) => LT.has(k) && CATOF.has(k)) && podStarts.every((s) => { const i = said.indexOf(s); return !(i > 0 && said[i - 1].kind === 'host' && MUSICY.has(said[i - 1].key)) || said[i - 1].key.startsWith('radio.show_open'); }),
    [...new Set(hostKeys.map((k) => CATOF.get(k)))].join(','));
  ok('אף פעם שני קולות ברדיו באותו זמן', A.over === 0, String(A.over));
  const ads = A.ev.filter((e) => e.type === 'radio:flash' && e.p.on && e.p.kind === 'ad');
  ok('פרסומות ממשיכות (ארוכות / קצרות של מרדכי), בהפסקות בין פריטים', ads.length >= 4 && ads.some((e) => /^shows\.ad\./.test(e.p.steps[0])) && ads.some((e) => /^radio\.ads\./.test(e.p.steps[0])), `${ads.length} פרסומות`);

  /* --- משקל: מרדכי ×2; weight מהנתונים --- */
  const two = (wB) => ({ podcasts: [{ id: 'pA', title: 'א: א', afterChapter: 0, segments: [{ key: 'shows.pod.bus.1', speakers: ['mordechai', 'aharon'], text: 'טקסט' }] },
    { id: 'pB', title: 'ב: ב', host: 'rivi', afterChapter: 0, ...(wB != null ? { weight: wB } : {}), segments: [{ key: 'shows.pod.rivi_app.1', speakers: ['rivi', 'shuki'], text: 'טקסט' }] }], segments: [] });
  async function firstShare(wB, n) {
    let a = 0;
    for (let i = 0; i < n; i++) { const S = mkSim({ shows: two(wB), fast: 50 }); await S.run(60, (W) => W.items().some((x) => x.kind === 'podcast')); if (W1(S) === 'pA') a++; }
    return a / n;
  }
  const W1 = (S) => (S.items().find((x) => x.kind === 'podcast') || {}).show;
  const sh1 = await firstShare(null, 500), sh2 = await firstShare(3, 500);
  ok('משקל: פודקאסט שמרדכי מגיש נבחר פי 2 (≈⅔ בבחירה הראשונה)', sh1 > 0.6 && sh1 < 0.74, sh1.toFixed(2));
  ok('weight מהנתונים מכובד (ב: weight 3 → מרדכי ≈ 0.4)', sh2 > 0.32 && sh2 < 0.48, sh2.toFixed(2));
  const mordPods = SH.podcasts.filter((p) => (p.host || 'mordechai') === 'mordechai');
  ok('בנתונים: מרדכי מגיש את רוב הפודקאסטים (host, ברירת מחדל — מרדכי)', mordPods.length / SH.podcasts.length >= 0.7, `${mordPods.length}/${SH.podcasts.length}`);
  // מכל הפודקאסטים: חלקם של אלה שמרדכי מגיש בחצי הראשון של הסבב — יותר מחלקם הכללי (העדפה מתונה, לא בלעדית)
  let early = 0, tot = 0;
  for (let i = 0; i < 40; i++) { const S = mkSim({ fast: 60 }); await S.run(1800, (W) => W.st().played >= Math.ceil(NP / 2)); for (const id of S.items().filter((x) => x.kind === 'podcast').slice(0, Math.floor(NP / 2)).map((x) => x.show)) { tot++; if (mordPods.some((p) => p.id === id)) early++; } }
  ok('העדפה מתונה: פודקאסטים של מרדכי מגיעים מוקדם יותר בסבב (לא רק הם)', early / tot > mordPods.length / NP && early < tot, `${(early / tot).toFixed(2)} מול ${(mordPods.length / NP).toFixed(2)}`);

  /* --- שמירה: localStorage (מדומה) — מופע חדש ממשיך את הסבב ואת הפודקאסט מאותה נקודה; save / load --- */
  const store = new Map();
  const B = mkSim({ fast: 4, store });
  await B.run(3 * 3600, (W) => W.st().played >= 3 && W.st().item && W.st().item.kind === 'pod' && W.st().pos && W.st().pos.i >= 1 && W.st().pos.t >= 3);
  const curB = B.st().item.id, posB = B.st().pos, heardB = B.st().heard.slice();
  B.L = false; B.step(0.5); B.step(0.5);
  ok('יציאה מהרכב / תחנה אחרת: הפודקאסט נעצר (בלי קול)', !B.cur && B.st().seq.paused, JSON.stringify(B.st().seq));
  const B2 = mkSim({ fast: 4, store });
  ok('מופע חדש (רענון): הסבב נשמר — מה שכבר נשמע, ואיפה עצרנו', JSON.stringify(B2.st().heard) === JSON.stringify(heardB) && B2.st().cur && B2.st().cur.id === curB && B2.st().cur.i === posB.i, JSON.stringify({ cur: B2.st().cur, posB }));
  await B2.run(120, (W) => W.said.some((s) => s.kind === 'show'));
  const r1 = B2.said.find((s) => s.kind === 'show');
  const part = SH.podcasts.find((p) => p.id === curB).segments[posB.i].key;
  ok('ממשיכים את אותו פודקאסט, אותו קטע, מאותה נקודה (שנייה אחורה)', r1 && r1.key === part && Math.abs(r1.off - (posB.t - 1)) < 1.6 && B2.items()[0].show === curB, r1 && `${r1.key} @${r1.off.toFixed(1)} (נעצר ב-${posB.t})`);
  const snap = B2.kt.save();
  const B3 = mkSim({ fast: 4 }); B3.kt.load(snap);
  ok('save / load (שמירת המשחק): אותו סבב ואותו מקום', JSON.stringify(B3.st().heard) === JSON.stringify(B2.st().heard) && B3.st().cur && B3.st().cur.id === curB);
  const B4 = mkSim({ fast: 4, store: new Map([['radio.kt', '{"heard":5,"cur":{"id":7},"lastAt":"x","mins":null}']]) });
  ok('שמירה פגומה — מתעלמים, בלי קריסה', Array.isArray(B4.st().heard) && B4.st().heard.length === 0 && B4.st().cur === null);
  const Bx = mkSim({ fast: 4, store: { get() { throw new Error('blocked'); }, set() { throw new Error('blocked'); }, has() { throw new Error('blocked'); } } });
  let threw = null; try { await Bx.run(60); } catch (e) { threw = e; }
  ok('localStorage חסום — עובד בלי שמירה', !threw && Bx.items().length >= 1, threw ? threw.message : '');

  /* --- שיר חסום → מיד לפודקאסט הבא, בלי הודעה; כולם חסומים → בלי שירים --- */
  const ids = SONGS.songs.map((s) => s.id);
  const C = mkSim({ fast: 4, block: ids, memoBlocked: ids.slice(2) });
  await C.run(2 * 3600, (W) => W.st().played >= 14);
  const blockedNext = C.songs.map((s) => { const nx = C.items().find((x) => x.t >= s.t && x.kind !== 'song'); return nx ? { kind: nx.kind, dt: nx.t - s.t } : null; });
  const errs = C.ev.filter((e) => e.type === 'radio:ticker' && e.p && e.p.kind === 'error');
  const between = C.songs.map((s) => { const nx = C.items().find((x) => x.t >= s.t && x.kind === 'podcast'); return C.said.filter((v) => v.t >= s.t && nx && v.t < nx.t && v.kind === 'host').length; });
  ok('שיר חסום → מיד הפודקאסט הבא (בלי מעבר של מרדכי)', C.songs.length === 2 && blockedNext.every((b) => b && b.kind === 'podcast' && b.dt <= 1.5) && between.every((n) => n === 0), JSON.stringify(blockedNext));
  ok('שיר חסום — בלי הודעה (לא בטקסט הרץ)', errs.length === 0, String(errs.length));
  ok('כל השירים חסומים (נזכרו) — לא מנסים יותר שירים, הפודקאסטים ממשיכים', C.songs.length === 2 && C.st().played >= 14 && ids.every((id) => C.memoB.has(id)), `${C.songs.length} ניסיונות · ${C.st().played} פודקאסטים`);
  const D = mkSim({ fast: 4, ytDown: true });
  await D.run(3 * 3600, (W) => W.songs.length >= 2 || W.t > 2.5 * 3600);
  const gapYt = D.songs.length >= 2 ? D.st().listen : null;
  ok('יוטיוב לא עולה כאן — בלי שירים לפחות 10 דק׳ האזנה, ואז מנסים שוב', D.songs.length >= 1 && (D.songs.length < 2 || D.songs[1].t - D.songs[0].t >= 600), D.songs.map((s) => Math.round(s.t)).join(',') + (gapYt ? '' : ''));

  /* --- רק מה שמוקלט --- */
  const recBus = (k) => !k.startsWith('shows.') || k.startsWith('shows.pod.bus.');
  const E = mkSim({ fast: 4, rec: recBus, chapter: 0 });
  await E.run(1800, (W) => W.st().mode === 'legacy');
  const ePods = E.items().filter((x) => x.kind === 'podcast').map((x) => x.show);
  const info = E.kt.info();
  ok('רק מוקלט: רק pod_bus מתנגן, ואחריו — "קול טורבו" הישנה (המלחין, מרדכי, פרסומות)', ePods.length === 1 && ePods[0] === 'pod_bus' && E.st().mode === 'legacy' && !E.kt.owns(), `${ePods.join(',')} · ${E.st().mode}`);
  ok('רשימת הפודקאסטים: לא מוקלט — "norec", לא נפתח — "locked"', info.pods.find((p) => p.id === 'pod_bus').state === 'heard' && info.pods.filter((p) => p.state === 'norec').length >= 4 && info.pods.filter((p) => p.state === 'locked').length >= 8,
    info.pods.map((p) => p.state || '-').join(','));
  const E2 = mkSim({ rec: (k) => !k.startsWith('shows.') });
  E2.step(0.5);
  ok('בלי אף פודקאסט מוקלט — "קול טורבו" הישנה מההתחלה', E2.st().mode === 'legacy' && !E2.kt.mutes());
  // כשהפודקאסט שוב זמין (15 דק׳ האזנה) — לוקחים את השידור בתחילת השיר הבא של המלחין
  E.audioOn = true;                                                    // עם שמע — המלחין מנגן; לוקחים את השידור רק בתחילת שיר
  await E.run(16 * 60);
  const want0 = E.kt.owns();
  const took = E.kt.songStart();
  E.audioOn = false;
  ok('אחרי 15 דק׳: בתחילת שיר של המלחין — חוזרים לפודקאסטים', !want0 && took && E.kt.owns() && E.kt.mutes());

  /* --- מבזק דחוף באמצע פודקאסט: עצירה → פתיחה → חדשות → חזרה → המשך מאותה נקודה --- */
  const F = mkSim({ fast: 1 });
  await F.run(1200, (W) => { const s = W.st(); return s.item && s.item.kind === 'pod' && s.seq.started && s.pos.t >= 20; });
  const p0 = F.st().pos, key0 = F.said.filter((s) => s.kind === 'show').pop();
  const n0 = F.said.length;
  F.F.news('race_win', true);
  await F.run(300, (W) => W.F.state().count >= 1 && !W.F.state().active && W.st().seq.started);
  const after = F.said.slice(n0);
  const onEv = F.ev.find((e) => e.type === 'radio:flash' && e.p.on && e.p.kind === 'news');
  ok('מבזק דחוף באמצע פודקאסט: מיד (לא מחכים לסוף)', onEv && after.length >= 4, after.map((s) => s.key).join(' → '));
  ok('הסדר: "סליחה על ההפרעה" / "רגע אחד" → החדשות (race_win) → "תודה שהקשבתם"', after.length >= 4 && KT_BREAKIN.includes(after[0].key) && CATOF.get(after[1].key) === 'race_win' && KT_BACK.includes(after[2].key),
    after.slice(0, 3).map((s) => s.key).join(' → '));
  ok('אחרי המבזק — אותו קטע של הפודקאסט, מאותה נקודה (שנייה אחורה)', after[3] && after[3].key === key0.key && Math.abs(after[3].off - (p0.t - 1)) < 1.6 && F.st().item.id === F.items().filter((x) => x.kind === 'podcast').pop().show,
    after[3] && `${after[3].key} @${after[3].off.toFixed(1)} (נעצר ב-${p0.t})`);
  ok('המבזק — בלי חפיפה של קולות', F.over === 0);
  // לא דחוף — בהפסקה הבאה, לא באמצע
  const n0b = F.ev.length;
  await F.run(130);                                                     // 90 שנ׳ ממבזק + קצת
  await F.run(1200, (W) => { const s = W.st(); return s.item && s.item.kind === 'pod' && s.seq.started && s.pos.i === 0 && s.pos.t > 3; });
  const n1 = F.ev.length, itemNow = F.st().item.id;
  F.F.news('stunt', false);
  const mid = await F.run(20, (W) => W.F.state().active);
  await F.run(1200, (W) => W.F.state().count >= 2);
  await F.run(600, (W) => W.ev.slice(n1).some((e) => e.type === 'radio:nowplaying' && e.p.show !== itemNow));
  const on2 = F.ev.slice(n1).find((e) => e.type === 'radio:flash' && e.p.on && e.p.kind === 'news');
  const endIt = F.ev.slice(n1).find((e) => e.type === 'radio:nowplaying' && e.p.show !== itemNow);
  void n0b;
  ok('לא דחוף (פעלול) — לא באמצע הפודקאסט; בהפסקה, לפני הפריט הבא', (!mid || on2.ph === 'break') && on2 && on2.ph === 'break' && endIt && on2.t <= endIt.t, `on=${on2 && Math.round(on2.t)} (${on2 && on2.ph}) next=${endIt && Math.round(endIt.t)}`);
  const fl = F.ev.filter((e) => e.type === 'radio:flash' && e.p.on);
  const close = fl.filter((e, i) => i && e.p.kind !== fl[i - 1].p.kind && e.t - fl[i - 1].t < 120);
  ok('כללי המבזק נשמרים: לפחות 2 דק׳ בין מבזק לפרסומת', close.length === 0, fl.map((e) => e.p.kind[0] + Math.round(e.t)).join(' '));

  /* --- זמן שידור: מרדכי נשמע יותר מכל דמות אחרת (הערכה, הכול מוקלט, כל הפרקים) --- */
  const G = mkSim({ fast: 1, realSong: true });
  const CAS = ['city_news', 'traffic', 'morning', 'evening', 'night', 'sports'], URG = ['race_win', 'police_chase', 'police_lost', 'weather_storm'];
  let nCas = 0, nUrg = 0, nEd = 0, nTalk = 0;
  for (let s = 0; s < 6 * 3600; s += 60) {
    await G.run(60);
    const m = s / 60;
    if (m % 40 === 7) G.dueQ.push({ show: SH.talks[nTalk++ % SH.talks.length], kind: 'talk' });    // אירוח — לכל היותר פעם ב-40 דק׳ (shows.js)
    if (m % 20 === 19) G.dueQ.push({ show: SH.news[nEd++ % SH.news.length], kind: 'news' });       // המהדורה — כל ~20 דק׳
    if (m % 8 === 3) G.F.news(CAS[nCas++ % CAS.length], false);
    if (m % 15 === 11) G.F.news(URG[nUrg++ % URG.length], true);
  }
  const air = G.air, speech = Object.entries(air).filter(([k]) => k !== 'song'), totS = speech.reduce((a, [, v]) => a + v, 0), totA = totS + (air.song || 0);
  speech.sort((a, b) => b[1] - a[1]);
  const pct = (v, t) => Math.round((v / t) * 100);
  const line = speech.slice(0, 6).map(([k, v]) => `${CH.get(k) || k} ${pct(v, totS)}%`).join(' · ');
  console.log(`   זמן שידור (6 שעות האזנה, הכול מוקלט): דיבור ${pct(totS, totA)}% · שירים ${pct(air.song || 0, totA)}% — מתוך הדיבור: ${line}`);
  const mins = G.st().mins;
  console.log('   לפי סוג (דק׳):', Object.entries(mins).map(([k, v]) => `${k}=${Math.round(v / 60)}`).join(' '));
  ok('מרדכי נשמע יותר מכל דמות אחרת (בערך פי 2 לפחות מהשני)', speech[0][0] === 'mordechai' && speech[0][1] >= 2 * speech[1][1], line);
  const podMin = (mins['mord:pod'] || 0) + (mins['other:pod'] || 0);
  ok('שירים — "רק מדי פעם" (שיר אחד לכל 2–3 פודקאסטים): פחות מ-40% מזמן השידור, ופחות מהפודקאסטים', (air.song || 0) / totA < 0.4 && (air.song || 0) > 0 && (mins.song || 0) < podMin, `שירים ${pct(air.song || 0, totA)}% · פודקאסטים ${Math.round(podMin / 60)} דק׳ · שירים ${Math.round((mins.song || 0) / 60)} דק׳`);

  /* --- talks.js: שיחות בתחנות היוטיוב (בלי דפדפן) --- */
  const T = { t: 0, st: 'lollie', said: [], held: [], cur: null, n: 0, store: new Map() };
  const fakeCh = { on: true, hold: (on, why) => T.held.push([on, why]) };
  const TK = createYtTalks({
    storage: { get: (k) => (T.store.has(k) ? JSON.parse(T.store.get(k)) : null), set: (k, v) => T.store.set(k, JSON.stringify(v)) },
    station: () => T.st, listening: (sid) => sid === T.st, audio: () => false, canPlay: () => true, now: () => T.t, rec: () => true, buffer: () => Promise.resolve(null),
    est: (p) => readTime(p.text) / 20, say: (q) => { const id = 'v' + (++T.n); T.cur = { id, dur: q.duration, left: q.duration, started: false }; T.said.push(q.lineId); return id; },
    stopVoice: (id) => { if (T.cur && T.cur.id === id) { T.cur = null; TK.voiceEnd(id); } }, busy: () => false, chapter: () => 6, choir: () => fakeCh, emit: () => {}, stationName: () => 'רדיו לולי',
  });
  TK.setData(SH);
  const runT = () => { for (let i = 0; i < 4000 && TK.active(); i++) { T.t += 0.25; if (T.cur) { if (!T.cur.started) { T.cur.started = true; TK.voiceStart(T.cur.id, T.cur.dur); } else { T.cur.left -= 0.25; if (T.cur.left <= 0) { const id = T.cur.id; T.cur = null; TK.voiceEnd(id); } } } TK.tick(); } };
  const kinds = [];
  for (let b = 1; b <= 40; b++) { const s = TK.atBreak('lollie'); if (s) { kinds.push(b + ':' + TK.state().cur.kind + ':' + TK.state().cur.id); runT(); } }
  const talkB = kinds.filter((k) => /:talk:/.test(k)).map((k) => +k.split(':')[0]);
  const gapsT = talkB.slice(1).map((b, i) => b - talkB[i]);
  ok('רדיו לולי: "האורח של לולי" (שמואל מארח) בערך כל 4–5 שירים', talkB.length >= 6 && gapsT.every((g) => g >= 4 && g <= 6), gapsT.join(','));
  ok('רדיו לולי: גם "הפינה של שמואל" מדי פעם', kinds.some((k) => /:seg:seg_shmuel/.test(k)), kinds.filter((k) => /:seg:/.test(k)).join(' '));
  ok('בזמן השיחה השיר הבא מחכה (hold "talk"), ואחריה ממשיך', T.held.length >= 2 && T.held.every(([on, why], i) => why === 'talk' && on === (i % 2 === 0)), JSON.stringify(T.held.slice(0, 4)));
  ok('השיחה עצמה — הקטעים המוקלטים של lollieTalks / הפינות, לפי הסדר', T.said.every((k) => /^shows\.(lollie|seg)\./.test(k)), T.said.slice(0, 3).join(','));
  T.st = 'choir'; T.said.length = 0;
  const kC = [];
  for (let b = 1; b <= 30; b++) { if (TK.atBreak('choir')) { kC.push(b + ':' + TK.state().cur.id); runT(); } }
  const cB = kC.map((k) => +k.split(':')[0]), gC = cB.slice(1).map((b, i) => b - cB[i]);
  ok('פרחי שמיים: "מאחורי השירים" בערך כל 5–6 שירים', cB.length >= 4 && gC.every((g) => g >= 5 && g <= 7) && T.said.every((k) => /^shows\.choir\./.test(k)), gC.join(',') + ' · ' + kC.slice(0, 3).join(' '));
  T.st = 'lollie';
  const TK2 = createYtTalks({ storage: { get: (k) => (T.store.has(k) ? JSON.parse(T.store.get(k)) : null), set: () => {} }, station: () => 'lollie', listening: () => true, audio: () => false, canPlay: () => true, now: () => 0, rec: () => true,
    buffer: () => Promise.resolve(null), est: () => 1, say: () => 'x', stopVoice: () => {}, busy: () => false, chapter: () => 6, choir: () => fakeCh, emit: () => {}, stationName: () => '' });
  ok('שיחות: הסבב נשמר (localStorage) — בלי חזרה עד שכולן נשמעו', JSON.stringify(TK2.state().st.lollie.talkHeard) === JSON.stringify(TK.state().st.lollie.talkHeard) && TK.state().st.lollie.talkHeard.length >= 1);
}

/* ===================================================== בדפדפן ===================================================== */
if (want(2) || want(3) || want(4)) {
  if (!argv.includes('--no-build')) {
    console.log('בונה…');
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  const { chromium } = await import('playwright');
  const { serve } = await import('../../tools/serve.mjs');
  const YT_RE = /youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|youtu\.be/;
  const server = await serve(DIST, 0);
  const browser = await chromium.launch({
    headless: !argv.includes('--headed'),
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  /* ה-IFrame API המדומה (כמו ב-lollie.mjs) */
  const STUB = fs.readFileSync(path.join(ROOT, 'tests/audio/lollie.mjs'), 'utf-8').match(/const STUB = `([\s\S]*?)`;/)[1];
  async function open(query, route) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [], yt = [];
    page.on('request', (r) => { if (YT_RE.test(r.url())) yt.push(r.url()); });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => { if (!YT_RE.test(r.url())) errors.push('requestfailed: ' + r.url()); });
    if (route === 'stub') await page.route(YT_RE, (r) => (/\/iframe_api/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB }) : r.abort('blockedbyclient')));
    await page.goto(server.url + query);
    await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 60000 });
    await page.waitForTimeout(150);
    return { page, errors, yt };
  }
  const ev = (page, fn, arg) => page.evaluate(fn, arg);
  const realErrors = (errs) => errs.filter((e) => !/Failed to load resource|ERR_BLOCKED_BY_CLIENT|net::ERR_/.test(e));
  const KS = (page) => ev(page, () => window.__TC3D.state().audio.kt);
  /* צעדי משחק עד שהתנאי מתקיים (kt — מצב קול טורבו, fl — המבזק שלה, ch — תחנת היוטיוב, tk — השיחות); כל האירועים — ב-window.__ev */
  async function stepUntil(page, cond, maxSteps = 2400, per = 30, pause = 10) {
    return ev(page, async ([c, max, per, pause]) => {
      const T = window.__TC3D, f = new Function('T', 'kt', 'fl', 'ch', 'tk', 'return ' + c);
      const L = window.__ev || (window.__ev = []);
      const grab = () => { const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); };
      for (let i = 0; i <= max; i += per) {
        T.step(per); await new Promise((r) => setTimeout(r, pause)); grab();
        const a = T.state().audio;
        if (f(T, a.kt, a.ktFlash, T.api('audio').choir(), a.talks)) return true;
      }
      return false;
    }, [cond, maxSteps, per, pause]);
  }
  const mark = (page) => ev(page, () => { const T = window.__TC3D, L = window.__ev || (window.__ev = []); const last = L.length ? L[L.length - 1].seq : 0; for (const e of T.events(300)) if (e.seq > last) L.push(e); return L.length ? L[L.length - 1].seq : 0; });
  const since = (page, seq) => ev(page, (s) => (window.__ev || []).filter((e) => e.seq > s).map((e) => ({ seq: e.seq, type: e.type, p: e.payload })), seq);

  try {
    // ===== 2) ?test&kt=1&rec=all — בשקט, כל השורות "מוקלטות" =====
    if (want(2)) {
      const { page, errors, yt } = await open('?test&kt=1&rec=all&ktfast=10&seed=3');
      await mark(page);
      const s0 = 0;                                                       // מההתחלה: "קול טורבו" היא תחנת ברירת המחדל
      await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kol_turbo'); T.step(5); });
      const p1 = await stepUntil(page, 'kt && kt.item && kt.item.kind === "pod" && kt.seq.started', 6000);
      const E0 = await since(page, s0);
      const vs = E0.filter((e) => e.type === 'audio:voice-start');
      const iPod = vs.findIndex((e) => /^shows\.pod\./.test(e.p.lineId || ''));
      ok('כניסה לקול טורבו: מרדכי פותח (show_open), ואז פודקאסט', p1 && iPod >= 1 && vs.slice(0, iPod).some((e) => /^radio\.show_open\./.test(e.p.lineId) && e.p.who === 'mordechai'), vs.slice(0, iPod + 1).map((e) => e.p.lineId).join(' → '));
      const np = await ev(page, () => window.__TC3D.api('audio').nowPlaying());
      ok('nowPlaying(): פודקאסט — שם הסדרה, הפרק והאורח', np && np.kind === 'podcast' && np.series && np.title && SH.podcasts.some((p) => p.title === np.title), JSON.stringify(np).slice(0, 160));
      const kNp = E0.filter((e) => e.type === 'radio:nowplaying').pop();
      ok('radio:nowplaying ו"קול טורבו · פודקאסט: …" בטקסט הרץ', kNp && kNp.p.kind === 'podcast' && E0.some((e) => e.type === 'radio:ticker' && /^קול טורבו · פודקאסט: /.test(e.p.text)));
      const st0 = await ev(page, () => window.__TC3D.state().audio);
      ok('המלחין של קול טורבו שותק בזמן הפודקאסטים', st0.kt.muted && st0.kt.mode === 'pod');
      // אפליקציית הרדיו
      await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
      await page.waitForTimeout(500);
      const ph = await ev(page, () => { window.__TC3D.step(1); const q = (s) => [...document.querySelectorAll('.tcui ' + s)]; return { lab: (q('.rd-np small')[0] || {}).textContent, b: (q('.rd-np b')[0] || {}).textContent, pods: q('.rd-song').length, live: q('.rd-song.live').length, rows: q('.rd-row').length, btns: q('.rd-st').length, about: q('.rd-music').map((x) => x.textContent).join(' ') }; });
      ok('אפליקציית הרדיו: "עכשיו · פודקאסט · <סדרה>", הפרק, וכל הפודקאסטים ברשימה (אחד "עכשיו")', /^עכשיו · פודקאסט/.test(ph.lab || '') && ph.b && ph.pods === SH.podcasts.length && ph.live === 1 && /בני פרידמן/.test(ph.about), JSON.stringify(ph).slice(0, 240));
      ok('אפליקציית הרדיו: לוח השידורים נשאר, וכפתורי התחנות — בלי שינוי', ph.rows >= SH.podcasts.length + 5 && ph.btns >= 6, `${ph.rows} שורות · ${ph.btns} כפתורים`);
      await page.screenshot({ path: path.join(SHOTS, '01_kt_podcast_phone.png') });
      await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
      // מבזק דחוף באמצע פודקאסט
      await stepUntil(page, 'kt && kt.item && kt.item.kind === "pod" && kt.seq.started && kt.pos.t >= 2', 6000, 10);
      const ks1 = await KS(page);
      const s1 = await mark(page);
      await ev(page, () => window.__TC3D.emit('race:finished', { place: 1 }));
      const f1 = await stepUntil(page, 'fl && fl.count >= 1 && !fl.active && kt.seq.started', 6000, 10);
      const E1 = await since(page, s1);
      const on1 = E1.find((e) => e.type === 'radio:flash' && e.p.on);
      const off1 = E1.find((e) => e.type === 'radio:flash' && !e.p.on);
      const v1 = E1.filter((e) => e.type === 'audio:voice-start');
      const mid1 = v1.filter((e) => on1 && off1 && e.seq > on1.seq && e.seq < off1.seq).map((e) => e.p.lineId);
      const res1 = v1.find((e) => off1 && e.seq > off1.seq);
      const first1 = (await since(page, 0)).filter((e) => e.type === 'audio:voice-start' && e.p.lineId === (res1 && res1.p.lineId))[0];
      ok('מבזק דחוף באמצע פודקאסט: הפודקאסט נעצר, מרדכי — breakin → race_win → back', f1 && on1 && on1.p.station === 'kol_turbo' && mid1.length === 3 && KT_BREAKIN.includes(mid1[0]) && CATOF.get(mid1[1]) === 'race_win' && KT_BACK.includes(mid1[2]), mid1.join(' → '));
      ok('אחרי המבזק — אותו קטע ממשיך מאותה נקודה (קצר יותר מההתחלה)', res1 && ks1.item && res1.p.lineId === SH.podcasts.find((p) => p.id === ks1.item.id).segments[ks1.pos.i].key && first1 && res1.p.duration < first1.p.duration - 0.5,
        res1 && `${res1.p.lineId} ${first1 && first1.p.duration}→${res1.p.duration}`);
      // שיר מיוטיוב (נגן שקט): הקדמה של מרדכי, "עכשיו · שיר", דלג → פודקאסט
      const s2 = await mark(page);
      const sg = await stepUntil(page, 'kt && kt.song && kt.song.playing', 30000, 60, 5);
      const E2 = await since(page, s2);
      const ks2 = await KS(page);
      const npS = await ev(page, () => window.__TC3D.api('audio').nowPlaying());
      const intro = E2.filter((e) => e.type === 'audio:voice-start' && SONG_INTRO.includes(e.p.lineId));
      ok('שיר מיוטיוב בין פודקאסטים — עם הקדמה של מרדכי, "עכשיו · שיר" והזמר', sg && intro.length >= 1 && npS && npS.kind === 'song' && SONGS.songs.some((s) => s.title === npS.title && s.artist === npS.artist),
        `${npS && npS.title} · ${npS && npS.artist} · ${intro.map((e) => e.p.lineId).join(',')}`);
      const win = await ev(page, () => document.querySelectorAll('.tc-yt').length);
      ok('הנגן גלוי (החלון בפינה)', win === 1, String(win));
      await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
      await page.waitForTimeout(400);
      const phS = await ev(page, () => { window.__TC3D.step(1); return { lab: (document.querySelector('.tcui .rd-np small') || {}).textContent, place: !!document.querySelector('.tcui .rd-yt'), docked: (document.querySelector('.tc-yt') || { classList: { contains: () => false } }).classList.contains('docked') }; });
      ok('אפליקציית הרדיו: "עכשיו · שיר מיוטיוב", מקום לנגן, והנגן מעוגן בטלפון', /שיר מיוטיוב/.test(phS.lab || '') && phS.place && phS.docked, JSON.stringify(phS));
      await page.screenshot({ path: path.join(SHOTS, '02_kt_song_phone.png') });
      await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
      const s3 = await mark(page);
      const sk = await ev(page, () => window.__TC3D.api('audio').choirSkip());
      const nx = await stepUntil(page, 'kt && kt.item && kt.item.kind === "pod" && !kt.song', 9000, 30, 5);
      const E3 = await since(page, s3);
      ok('"דלג" בשיר — הפודקאסט הבא, והנגן נסגר', sk && nx && E3.some((e) => e.type === 'radio:nowplaying' && e.p.kind === 'podcast') && (await ev(page, () => document.querySelectorAll('.tc-yt').length)) === 0);
      // שמירה וטעינה של הסבב
      await stepUntil(page, 'kt && kt.item && kt.item.kind === "pod" && kt.pos && kt.pos.i >= 1', 9000, 10);
      const sv = await KS(page);
      await ev(page, () => window.__TC3D.save('kt_test'));
      const moved = await stepUntil(page, `kt && kt.item && kt.item.kind === "pod" && kt.item.id !== ${JSON.stringify(sv.item.id)}`, 30000, 60, 5);
      await ev(page, () => { window.__TC3D.load('kt_test'); window.__TC3D.step(2); });
      const back = await stepUntil(page, `kt && kt.item && kt.item.id === ${JSON.stringify(sv.item.id)} && kt.seq.started`, 3000, 10);
      const ks4 = await KS(page);
      ok('שמירה וטעינה: חוזרים לאותו פודקאסט ולאותו קטע, ולאותו סבב', moved && back && ks4.pos.i === sv.pos.i && JSON.stringify(ks4.heard) === JSON.stringify(sv.heard), `${sv.item.id} ${sv.pos.i}/${sv.pos.t} → ${ks4.item && ks4.item.id} ${ks4.pos && ks4.pos.i}/${ks4.pos && ks4.pos.t}`);
      // תחנה אחרת → הפודקאסט נעצר; חזרה → ממשיך
      await stepUntil(page, 'kt && kt.seq.started && kt.pos.t >= 1', 3000, 10);
      const k5 = await KS(page);
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('english'); T.step(30); });   // r8-music: "שמחה" כבר לא תחנה (גיבוי בלבד)
      const k6 = await KS(page);
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); T.step(2); });
      const back2 = await stepUntil(page, 'kt && kt.seq.started', 2000, 10);
      const k7 = await KS(page);
      ok('תחנה אחרת — הפודקאסט נעצר (המלחין חוזר); חזרה — ממשיך מאותו מקום', k6.seq.paused && !k6.muted && back2 && k7.item.id === k5.item.id && k7.pos.i === k5.pos.i, `${k5.item.id}/${k5.pos.i} → ${k7.item && k7.item.id}/${k7.pos && k7.pos.i}`);
      ok('?test: אפס בקשות ליוטיוב', yt.length === 0);
      ok('?test&kt=1&rec=all: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
      await page.close();
    }

    // ===== 3) ?test&kt=1 — רק ההקלטות האמיתיות =====
    if (want(3)) {
      const { page, errors } = await open('?test&kt=1&ktfast=20&seed=4');
      await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kol_turbo'); T.step(5); });
      const I = await ev(page, () => window.__TC3D.api('audio').kolTurbo());
      // ההקלטות האמיתיות משתנות (03.12: רוב הפודקאסטים כבר מוקלטים) — הציפיות מחושבות מ-QUEUE_shows.json
      const QS = J('data/voices/QUEUE_shows.json').queue;
      const podDone = (id) => { const ks = QS.filter((x) => x.key.startsWith('shows.pod.' + id.replace(/^pod_/, '') + '.')); return ks.length > 0 && ks.every((x) => x.status === 'done'); };
      const recd = I.pods.filter((p) => p.state !== 'norec' && p.state !== 'locked').map((p) => p.id);
      const norec = I.pods.filter((p) => p.state === 'norec').map((p) => p.id);
      ok('הפודקאסטים המוקלטים זמינים, והלא מוקלטים — "בקרוב" (לפי QUEUE_shows.json)', recd.length >= 1 && recd.every(podDone) && norec.every((id) => !podDone(id)), I.pods.map((p) => p.id.replace('pod_', '') + ':' + (p.state || '-')).join(' '));
      const s0 = await mark(page);
      const p = await stepUntil(page, 'kt && kt.item && /^pod_/.test(kt.item.id || "")', 6000);
      const first = await ev(page, () => { const k = window.__TC3D.api('audio').kolTurbo(); return k && k.item ? k.item.id : (window.__TC3D.state().audio.kt || {}).item?.id; });
      await stepUntil(page, 'false', 1500, 60, 5);
      const E = await since(page, s0);
      const shown = [...new Set(E.filter((e) => e.type === 'audio:voice-start' && /^shows\.pod\./.test(e.p.lineId || '')).map((e) => e.p.lineId))];
      const okPod = (k) => { const m = /^shows\.pod\.(.+)\.\d+$/.exec(k); return !!m && podDone('pod_' + m[1]); };
      ok('פודקאסט מוקלט מתנגן — רק קטעים מוקלטים', p && shown.length >= 1 && shown.every(okPod), (first || '?') + ' · ' + shown.join(','));
      ok('?test&kt=1: אין שגיאות בקונסול', errors.length === 0, errors.slice(0, 3).join(' | '));
      await page.close();
    }

    // ===== 4) IFrame API מדומה — שיר חסום בקול טורבו; השיחות בלולי ובפרחי שמיים =====
    if (want(4)) {
      const { page, errors } = await open('?test&kt=1&yt=1&rec=all&ktfast=20&seed=3', 'stub');
      const ids = SONGS.songs.map((s) => s.id);
      await ev(page, (u) => { window.__ytBlock = {}; for (const id of u) window.__ytBlock[id] = 'error'; }, ids);
      await ev(page, () => { const T = window.__TC3D; T.step(20); T.api('audio').setStation('kol_turbo'); T.step(5); });
      const s0 = await mark(page);
      const tried = await stepUntil(page, 'kt && kt.log.some((l) => l.k === "song:blocked")', 40000, 60, 5);
      const nx = await stepUntil(page, 'kt && kt.item && kt.item.kind === "pod" && kt.seq.started', 3000, 10);
      const E = await since(page, s0);
      const iB = E.findIndex((e) => e.type === 'radio:choir' && e.p.station === 'kol_turbo' && e.p.on);
      const after = E.slice(iB);
      const firstNp = after.find((e) => e.type === 'radio:nowplaying');
      const toast = await ev(page, () => [...document.querySelectorAll('.tcui .toast')].map((t) => t.textContent).join(' | '));
      const ytm = await ev(page, () => window.__TC3D.state().audio.yt);
      ok('שיר חסום בקול טורבו → מיד הפודקאסט הבא', tried && nx && firstNp && firstNp.p.kind === 'podcast' && !after.slice(0, after.indexOf(firstNp)).some((e) => e.type === 'audio:voice-start' && e.p.channel === 'radio' && !/^radio\.song_transition/.test(e.p.lineId || '')),
        firstNp && `${firstNp.p.kind} · ${firstNp.p.title}`);
      ok('שיר חסום — בלי הודעה (טוסט / טקסט רץ) ונזכר כחסום', !/השיר לא נטען|לא ניתן לנגן/.test(toast) && !E.some((e) => e.type === 'radio:ticker' && e.p.kind === 'error') && ytm.blocked >= 1, `${ytm.blocked} חסומים`);
      // רדיו לולי: שמואל מארח בין שירים
      const lolIds = new Set(LOL.songs.map((s) => s.id));
      // השיחות נפתחות בסיפור (afterChapter 2–4) — סוף פרק 3
      await ev(page, () => { window.__ytBlock = {}; const T = window.__TC3D; T.emit('story:chapter', { chapter: 4 }); T.step(5); T.api('audio').setStation('lollie'); T.step(20); });
      const sL = await mark(page);
      let gotTalk = false, held = null, songsL = 0;
      const kindsL = [];
      for (let i = 0; i < 20 && !gotTalk; i++) {
        const pl = await stepUntil(page, '(!!ch && ch.playing) || (tk && tk.cur)', 9000, 30, 5);
        const tk = await ev(page, () => window.__TC3D.state().audio.talks);
        if (tk.cur) {
          kindsL.push(tk.cur.kind + ':' + tk.cur.id);
          if (tk.cur.kind === 'talk') { gotTalk = true; held = await ev(page, () => window.__TC3D.api('audio').choir()); break; }
          await stepUntil(page, '!(tk && tk.cur) && !!ch && ch.playing', 20000, 30, 5);   // הפינה של שמואל — עד סופה, והשיר הבא
          continue;
        }
        if (!pl) break;
        songsL++;
        await ev(page, () => { const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
        await stepUntil(page, '!(ch && ch.playing)', 300, 10, 10);
      }
      const EL = await since(page, sL);
      const npL = EL.filter((e) => e.type === 'radio:nowplaying' && e.p.station === 'lollie' && e.p.kind === 'show').pop();
      ok('רדיו לולי: "האורח של לולי" — שמואל מארח בין שירים (וגם "הפינה של שמואל")', gotTalk && npL && SH.lollieTalks.some((t) => t.title === npL.p.title), `${songsL} שירים · ${kindsL.join(' ')} · ${npL && npL.p.title}`);
      ok('בזמן השיחה — השיר הבא מחכה ("שיחה באולפן")', held && held.held && held.holdKind === 'talk' && !held.playing && /שיחה באולפן/.test(held.msg || ''), held && `${held.holdKind} · ${held.msg}`);
      ok('אפליקציית הרדיו / choir(): פרטי השיחה (talk)', held && held.talk && held.talk.title === (npL && npL.p.title));
      await ev(page, () => { const T = window.__TC3D; T.api('ui').openPhone('radio'); T.step(1); });
      await page.waitForTimeout(400);
      const phL = await ev(page, () => { window.__TC3D.step(1); return { lab: (document.querySelector('.tcui .rd-choir .rd-np small') || {}).textContent, b: (document.querySelector('.tcui .rd-choir .rd-np b') || {}).textContent }; });
      ok('אפליקציית הרדיו בלולי: "עכשיו · שיחה באולפן / פינה" ושם השיחה', /שיחה באולפן|פינה/.test(phL.lab || '') && npL && phL.b === npL.p.title, JSON.stringify(phL));
      await page.screenshot({ path: path.join(SHOTS, '03_lollie_talk_phone.png') });
      await ev(page, () => { const T = window.__TC3D; T.api('ui').closePhone(); T.step(2); });
      const after2 = await stepUntil(page, '!(tk && tk.cur) && !!ch && ch.playing', 20000, 30, 5);
      const EL2 = await since(page, sL);
      const talkLines = EL2.filter((e) => e.type === 'audio:voice-start' && /^shows\.(lollie|seg)\./.test(e.p.lineId || ''));
      ok('אחרי השיחה — השיר הבא מתנגן; השיחה — הקטעים המוקלטים', after2 && talkLines.length >= 1 && lolIds.has((await ev(page, () => window.__TC3D.api('audio').choir())).id), talkLines.map((e) => e.p.lineId).join(','));
      // פרחי שמיים: "מאחורי השירים"
      await ev(page, () => { const T = window.__TC3D; T.api('audio').setStation('choir'); T.step(20); });
      const sC = await mark(page);
      let gotC = false, songsC = 0;
      for (let i = 0; i < 20 && !gotC; i++) {
        const pl = await stepUntil(page, '(!!ch && ch.playing) || (tk && tk.cur)', 9000, 30, 5);
        const tk = await ev(page, () => window.__TC3D.state().audio.talks);
        if (tk.cur) { gotC = tk.cur.sid === 'choir'; break; }
        if (!pl) break;
        songsC++;
        await ev(page, () => { const p = window.__yt.players[window.__yt.players.length - 1]; p._st(0, 5); });
        await stepUntil(page, '!(ch && ch.playing)', 300, 10, 10);
      }
      const EC = await since(page, sC);
      const npC = EC.filter((e) => e.type === 'radio:nowplaying' && e.p.station === 'choir' && e.p.kind === 'show').pop();
      ok('פרחי שמיים: "מאחורי השירים" בין שירים', gotC && npC && SH.choirTalks.some((t) => t.title === npC.p.title), `${songsC} שירים · ${npC && npC.p.title}`);
      const re = realErrors(errors);
      ok('IFrame API מדומה: אין שגיאות בקונסול', re.length === 0, re.slice(0, 3).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} עברו${failed.length ? ' — נכשלו: ' + failed.map((r) => r.name).join(' · ') : ''}`);
if (want(2) || want(3) || want(4)) console.log('צילומים: ' + SHOTS);
process.exit(failed.length ? 1 : 0);

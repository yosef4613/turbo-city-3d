// "קול טורבו" מבפנים (מכונה 63) — על ערכת החדרים. התוכנית: radio_data.js, המצבים: radio_logic.js, הציורים: radio_art.js, הריהוט: radio_draw.js.
// למשימות: rooms().onEnter('radio', (R) => { R.command('on_air', true); R.anchor('studio_guest') … }). הפקודות: on_air, host_hidden, phones_blink, speakers_hidden.
// האירועים: rooms:action {building:'radio', action, id}.
import { m } from './kit_mat.js';
import * as D from './radio_data.js';
import * as L from './radio_logic.js';
import * as T from './radio_text.js';
import * as Art from './radio_art.js';
import { toStoreys, furnisher, pt, at, sheet, sheetStep } from './civic_build.js';
import { DRAW, AFTER, roomStyles, DOORS } from './radio_draw.js';

const item = (id) => D.ITEMS.find((q) => q.id === id);
const EVENTS = ['audio:voice-start', 'audio:voice-end', 'radio:ticker', 'radio:flash'];

// ---------- שידור הברכה: גם כשהשחקן כבר בחוץ ----------
let inside = false, timer = null;
function announce(ctx, air) {
  const A = (id) => { try { return ctx.api(id); } catch { return null; } };
  const au = A('audio'), ui = A('ui');
  if (au && au.ticker) au.ticker(air.text);
  if (ui && ui.toast) { ui.toast(air.text, { icon: 'talk', ms: 9000 }); if (air.reply) setTimeout(() => ui.toast(air.reply, { icon: 'info', ms: 6000 }), 9500); }
  ctx.emit('rooms:action', { building: 'radio', room: null, action: 'greeting_aired', id: 'greeting_aired', value: air.to });
}
const speaking = (ctx) => { try { return !!ctx.api('audio').speaking(); } catch { return false; } };
const coreMode = (ctx) => { try { return ctx.api('core').mode(); } catch { return 'play'; } };
function watchOutside(ctx, mem) {
  if (timer || typeof setInterval !== 'function') return;
  timer = setInterval(() => {
    if (inside) return;
    const st = L.load(mem.state); if (!st.save.queue.length) { clearInterval(timer); timer = null; return; }
    const r = L.airStep(st, ctx.clock.t, { speaking: speaking(ctx), core: coreMode(ctx) });
    if (r.air) { mem.state = L.save(r.st); announce(ctx, r.air); }
  }, 2000);
}

// ---------- מצב ----------
const au = (R) => R.api('audio');
/** רדיו בחדר (מכונה 42, אולי עוד לא מוזג): נדלק בכניסה וחייב להיכבות בכל דרך יציאה */
const roomRadio = (R, on) => { if (R.rad) R.rad.radio = on; try { au(R)?.roomRadio?.(on); } catch { /* */ } };
const audioState = (R) => ({
  air: (() => { try { const v = au(R)?.onAir?.(); return v === undefined ? undefined : !!v; } catch { return undefined; } })(),
  station: R.call('audio', 'station'), core: coreMode(R.ctx), player: R.call('player', 'mode'), ctx: R.call('audio', 'ctxState'), now: R.call('audio', 'nowPlaying'),
  phase: (R.call('audio', 'kolTurbo') || {}).phase, monitor: false, radioLine: R.rad.sense.radioLine, flash: R.rad.sense.flash,
});
const prog = (R) => { try { return R.api('missions').progress(); } catch { return null; } };
const activeId = (R) => { try { const a = R.api('missions').active(); return a && a.id; } catch { return null; } };
const day = (R) => (R.ctx.clock ? R.ctx.clock.day : 1);
const emit = (R, id, value) => R.emit('rooms:action', { building: 'radio', room: R.room(), action: id, id, value });
const keep = (R) => { R.mem.state = L.save(R.rad.st); };

// ---------- דפים על המסך ----------
function closeSheet(R) { R.locked = false; if (R._sheet) R._sheet.close(); }
// דף שתופס שליטה משתחרר לבד: יוסף הועבר ממקומו, או חצי דקה בלי נגיעה
function watchSheet(R) {
  const S = R._sheet, A = R.rad; if (!S || !S.keys) { A.held = null; return; }
  const I = R.ctx.input, H = A.held && A.held.S === S ? A.held : (A.held = { S, x: R.st.x, z: R.st.z, t: R.t() });
  if (['left', 'right', 'up', 'down', 'action', 'use'].some((k) => I.pressed(k) || I.down(k))) H.t = R.t();
  if (Math.hypot(R.st.x - H.x, R.st.z - H.z) > 0.6 || R.t() - H.t > 30) { if (A.st.rec.phase !== 'idle' && A.st.rec.phase !== 'review') { A.st.rec = L.recNew(); R.redraw('rec'); } closeSheet(R); A.held = null; }
}
function browse(R, o) {
  let i = o.start || 0; const n = o.n;
  sheet(R, { title: o.title, w: o.w, h: o.h, live: true, foot: n > 1 ? '◄ ► לדפדף · F או E — לסגור' : 'F או E — לסגור', draw: (g, w, h) => o.draw(g, w, h, i), keys: (Q, I) => {
    if (n > 1 && I.pressed('left')) { I.consume('left'); i = (i + 1) % n; } else if (n > 1 && I.pressed('right')) { I.consume('right'); i = (i + n - 1) % n; } else if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); closeSheet(Q); }
  } });
}

// ---------- חידון ----------
function quizStart(R) {
  const A = R.rad; A.st.quiz = L.quizNew(Math.floor(R.ctx.clock.t * 997) + day(R) * 31 + A.st.save.plays, prog(R), A.st.save.seen); quizAsk(R);
}
function quizAsk(R) {
  const v = L.quizView(R.rad.st.quiz);
  R.menu(`${v.topic} · ${v.n}/${v.of} — ${v.q}`, v.answers.map((label, k) => ({ label, run: () => {
    const A = R.rad; A.st.quiz = L.quizAnswer(A.st.quiz, k); R.sfx(A.st.quiz.ok ? 'ding' : 'uiDeny', { volume: 0.5 });
    R.menu(L.quizSay(A.st.quiz), [{ label: A.st.quiz.i + 1 >= A.st.quiz.qs.length ? 'לתוצאות' : 'לשאלה הבאה', run: () => {
      A.st.quiz = L.quizNext(A.st.quiz);
      if (A.st.quiz.phase !== 'end') { quizAsk(R); return; }
      const say = L.quizSay(A.st.quiz), right = A.st.quiz.right, r = L.quizFinish(A.st, day(R)); A.st = r.st; if (r.pay) R.earn(r.pay, 'quiz'); keep(R); emit(R, 'quiz_done', right);
      R.toast(say + (r.pay ? ` · ₪${r.pay}` : ''), 'info', 6000);
    } }]);
  } })));
}

// ---------- הקלטת ברכה ----------
function recordMenu(R) {
  const A = R.rad;
  if (A.st.rec.phase === 'review') return review(R);
  if (A.st.save.queue.length >= 3) return void R.toast(T.RECORD_TEXT.full, 'talk', 4500);
  const L0 = L.recipients(prog(R));
  const who = () => R.menu(T.RECORD_TEXT.who, L0.map((p) => ({ label: p.to, item: { art: { kind: 'person' } }, run: () => what(p.id) })));
  const what = (to) => R.menu(T.RECORD_TEXT.what, T.GREETINGS.map((g) => ({ label: g.name, item: { verb: 'להקליט', art: { kind: 'mic' } }, run: () => record(R, to, g.id) })));
  who();
}
function record(R, to, greet) {
  const A = R.rad; A.st.rec = L.recStart(A.st.rec, to, greet, R.t()); R.redraw('rec');
  sheet(R, { title: 'הקלטה', w: 760, h: 420, live: true, foot: 'E — לעזוב', keys: (Q, I) => { if (I.pressed('use')) { I.consume('use'); A.st.rec = L.recNew(); closeSheet(Q); } }, draw: (g, w, h) => {
    const v = L.recView(A.st.rec, R.t());
    g.fillStyle = '#10232b'; g.fillRect(0, 0, w, h); g.save(); g.translate(20, 16); Art.waveScreen(g, 720, 236, v); g.restore();
    g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFE08A'; g.font = `800 30px ${Art.FONT}`; g.fillText(T.RECORD_TEXT[v.phase] || '', w / 2, 284);
    g.fillStyle = '#fff'; g.font = `600 26px ${Art.FONT}`; wrap(g, v.text, w / 2, 328, w - 60, 34, v.phase === 'rec' || v.phase === 'play' ? v.words : v.text.length);
  } });
}
function wrap(g, s, x, y, max, lh, n) { let line = '', k = 0; const out = []; for (const w of String(s).slice(0, Math.max(0, n)).split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } out.push(line); for (const l of out) g.fillText(l, x, y + k++ * lh); }
function review(R) {
  const A = R.rad;
  R.menu(T.RECORD_TEXT.review, [
    { label: T.RECORD_TEXT.ok, run: () => { const r = L.recApprove(A.st, R.ctx.clock.t, day(R)); A.st = r.st; keep(R); R.redraw('rec'); if (r.ok) { R.sfx('ding', { volume: 0.5 }); emit(R, 'greeting_sent'); watchOutside(R.ctx, R.mem); } R.toast(r.ok ? T.RECORD_TEXT.sent : T.RECORD_TEXT.full, 'talk', 4500); } },
    { label: T.RECORD_TEXT.redo, run: () => record(R, A.st.rec.to, A.st.rec.greet) },
    { label: T.RECORD_TEXT.cancel, run: () => { A.st.rec = L.recNew(); R.redraw('rec'); } },
  ]);
}

// ---------- כיסא האורח ----------
function guest(R) {
  const q = item('chair_guest'), p = pt(q.x, q.z, q.ry), o = D.ACTIONS.find((a) => a.id === 'guest').at, out = pt(o.x, o.z), away = L.hostWhere(R.rad.st, activeId(R)) !== 'in';
  R.sit({ x: p.x, z: p.z, yaw: p.yaw, outX: out.x, outZ: out.z, seatH: 0.46 }); R.st.pitch = -0.1;
  const line = L.guestLine(prog(R), R.rad.st.save.guest, away); R.rad.st.save.guest++; keep(R); emit(R, 'guest_sat', away ? 0 : 1);
  if (away) R.toast(line, 'info', 6000); else R.after(0.5, () => { R.rad.guestTalk = R.t() + 6; R.say('mordechai', line, 6.5); });
}

// ---------- קונסולה, מיון, ספרייה ----------
function mixer(R) {
  const A = R.rad; let i = 0; if (A.mix.done) A.mix = L.mixNew();
  sheet(R, { title: 'הקונסולה', w: 640, h: 440, live: true, foot: '▲▼ להזיז · ◄► ערוץ · F או E — לקום', draw: (g, w, h) => {
    g.fillStyle = '#263238'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFE08A'; g.font = `800 26px ${Art.FONT}`; g.fillText(A.mix.done ? 'איזון מושלם!' : 'כל מחוון לפס הירוק', w / 2, 30);
    T.MIXER.forEach((c, k) => { const x = w - 90 - k * 150, y0 = 80, H = 270, v = A.mix.v[k]; g.fillStyle = k === i ? '#3d5560' : '#1b2428'; g.fillRect(x - 58, 56, 116, 350); g.fillStyle = '#0b1012'; g.fillRect(x - 5, y0, 10, H); g.fillStyle = '#35a864'; g.fillRect(x - 30, y0 + H * (1 - c.hi), 60, H * (c.hi - c.lo)); g.fillStyle = v >= c.lo && v <= c.hi ? '#7dffb0' : '#f2a33a'; g.fillRect(x - 34, y0 + H * (1 - v) - 9, 68, 18); g.fillStyle = '#fff'; g.font = `700 24px ${Art.FONT}`; g.fillText(c.name, x, 382); });
  }, keys: (Q, I) => {
    const move = (d) => { A.mix = L.mixSet(A.mix, i, A.mix.v[i] + d); if (A.mix.done) { Q.toast(T.MIXER_TEXT.done, 'talk', 4500); Q.sfx('ding', { volume: 0.5 }); emit(Q, 'mixer_done'); closeSheet(Q); } else Q.sfx('uiClick', { volume: 0.3 }); };
    if (I.pressed('left')) { I.consume('left'); i = Math.min(3, i + 1); } else if (I.pressed('right')) { I.consume('right'); i = Math.max(0, i - 1); } else if (I.pressed('up')) { I.consume('up'); move(0.08); } else if (I.pressed('down')) { I.consume('down'); move(-0.08); } else if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); closeSheet(Q); }
  } });
  R.toast(T.MIXER_TEXT.ask, 'talk', 4000);
}
function sortAsk(R) {
  const A = R.rad, r = T.RECORDS.find((x) => x.id === A.sort.list[A.sort.i]);
  R.menu(T.SORT_TEXT.ask.replace('{name}', r.name), Object.entries(T.BINS).map(([id, label]) => ({ label, item: { verb: 'לשים כאן', art: { kind: 'tape2' } }, run: () => {
    const q = L.sortPut(A.sort, id); A.sort = q.S;
    if (A.sort.done) { R.toast(T.SORT_TEXT.done, 'talk', 4500); R.sfx('ding', { volume: 0.5 }); emit(R, 'sort_done', A.sort.miss); return; }
    R.toast(q.ok ? T.SORT_TEXT.right : T.SORT_TEXT.wrong, 'talk', 2200); R.after(0.5, () => sortAsk(R));
  } })));
}
function listen(R) {
  const list = L.tapes(prog(R));
  const pick = () => R.menu('איזו הקלטה?', list.map((t) => ({ label: t.name, item: { verb: 'להשמיע', art: { kind: 'tape2' } }, run: () => {
    const r = L.listenStart(t, R.call('audio', 'line', t.key), speaking(R.ctx)); if (!r.ok) return void R.toast(T.LISTEN_TEXT[r.why], 'info', 3000);
    const c = item('chair_lib'), p = pt(c.x, c.z, c.ry), o = D.ACTIONS.find((a) => a.id === 'listen').at, q = pt(o.x, o.z); R.sit({ x: p.x, z: p.z, yaw: p.yaw, outX: q.x, outZ: q.z });
    R.rad.spin = R.t() + 12; R.call('audio', 'say', r.say.char, r.say.text, { lineId: r.say.lineId }); R.toast(T.LISTEN_TEXT.playing, 'info', 2500); emit(R, 'listened', t.key);
  } })));
  pick();
}
function station(R) {
  const list = R.call('audio', 'stations') || [], opts = [...list, { id: 'off', name: 'לכבות' }];
  const pick = () => R.menu('מה מתנגן ברדיו?', opts.map((s, i) => ({ label: s.name, item: { verb: s.id === 'off' ? 'לכבות' : 'להפעיל', art: s.id === 'off' ? { kind: 'no' } : { kind: 'radio2', c: ['#8a4a2a', '#2f6f8f', '#7a2f3f', '#3f7a4a', '#5a4a8a', '#b0762a'][i % 6] } }, run: () => { const r = L.stationPick(list, s.id, speaking(R.ctx)); if (!r.ok) return void R.toast(T.LISTEN_TEXT.busy, 'info', 3000); R.call('audio', 'setStation', r.id); R.redraw('station'); R.redraw('ticker'); R.toast('הבורר על ״' + s.name + '״. ' + (au(R)?.roomRadio ? 'נשמע כאן וברכב' : 'נשמע ברכב'), 'info', 3500); } })));
  pick();
}

// ---------- הפעולות ----------
const RUN = {
  quiz: quizStart,
  certs: (R) => browse(R, { title: 'התעודות', w: 720, h: 512, n: 12, start: (R.rad.cert = ((R.rad.cert ?? -1) + 1) % 12), draw: (g, w, h, i) => Art.certificate(g, w, h, { i }) }),
  ask: (R) => { const v = L.nowView(R.rad.lamp || { on: false }, audioState(R), L.hostWhere(R.rad.st, activeId(R)) === 'away'); R.say('reception', L.deskSay(v, L.hostWhere(R.rad.st, activeId(R)) === 'away', R.rad.desk++), 5.5); },
  old_radio: (R) => { R.toast(T.OLD_RADIO_TEXT, 'info', 7000); R.sfx('uiClick', { volume: 0.5 }); },
  record: recordMenu,
  cards: (R) => browse(R, { title: 'הברכות', w: 924, h: 504, n: 1, draw: (g, w, h) => Art.cardsBoard(g, w, h, { sent: R.rad.st.save.sent }) }),
  guest,
  photos: (R) => { const P = L.photosOn(R.rad.st.save.photos); browse(R, { title: 'קיר התמונות', w: 660, h: 500, n: P.length, draw: (g, w, h, i) => Art.photo(g, w, h, { i, on: P[i].on }) }); },
  rope: (R) => R.toast(T.ROPE_TEXT, 'info', 6500),
  mixer,
  reels: (R) => { R.rad.reels = !R.rad.reels; R.toast(T.REELS_TEXT[R.rad.reels ? 'on' : 'off'], 'info', 4000); R.sfx('uiClick', { volume: 0.5 }); },
  schedule: (R) => browse(R, { title: 'לוח השידורים', w: 1024, h: 570, n: 1, draw: (g, w, h) => Art.schedule(g, w, h) }),
  ideas: (R) => { if (R.rad.st.save.ideaDay === day(R)) return void R.toast(T.IDEA_DONE, 'info', 3500); R.menu('מה מציעים?', T.IDEAS.filter((q) => !R.rad.st.save.ideas.includes(q.id)).map((q) => ({ label: q.name, run: () => { const r = L.ideaPick(R.rad.st, q.id, day(R)); R.rad.st = r.st; if (r.ok) { keep(R); R.redraw('ideas'); R.toast(r.say, 'talk', 5000); R.sfx('uiClick', { volume: 0.5 }); } } }))); },
  listen,
  sort: (R) => { R.rad.sort = L.sortNew(day(R) * 97 + (R.rad.sorts = (R.rad.sorts || 0) + 1)); sortAsk(R); },
  station,
  speaker: (R) => { const r = L.speakerTap(R.rad.st); R.rad.st = r.st; R.rad.tap = { t: R.t(), n: r.n }; R.toast(r.say, 'talk', 3500); R.sfx(r.n === 2 ? 'clank' : 'ding', { volume: 0.7 }); },
  cargo: (R) => { const c = R.rad.cargo; R.rad.cargo = { open: !c.open, t: R.t() }; R.toast(T.CARGO_TEXT[c.open ? 'close' : 'open'], 'info', 3500); R.sfx('airBrake', { volume: 0.35 }); },
};
const ACTIONS = D.ACTIONS.map((a) => { const p = pt(a.at.x, a.at.z); return { id: a.id, room: a.room, at: [p.x, p.z], r: 1.15, text: a.label, run: (R) => { RUN[a.id](R); }, when: a.id === 'guest' ? (R) => !R.st.seated : undefined }; });

// ---------- האנשים ----------
const LOOK = { reception: ['clerk', 0], technician: ['tech', 0], father: ['visitor', 2], child: ['boy', 1], operator: ['tech', 3], editor_1: ['visitor', 4], editor_2: ['visitor', 1], librarian: ['elder', 0], storeman: ['worker', 1] };
const PEOPLE = D.PEOPLE.map((q) => {
  const d = { id: q.id, name: q.name, room: q.room, at: q.seat ? { ...pt(q.x, q.z, q.ry), sit: true, desk: true } : at(q.spots ? q.spots[0].x : q.x, q.spots ? q.spots[0].z : q.z, q.spots ? q.spots[0].ry : q.ry) };
  if (q.id === 'mordechai') Object.assign(d, { name: 'מרדכי', char: 'mordechai', do: 'sit' });
  else Object.assign(d, { role: LOOK[q.id][0], v: LOOK[q.id][1], do: q.seat ? (q.pose === 'argue' ? 'talk' : 'type') : q.pose === 'point' ? 'point' : 'stand' });
  if (q.spots) Object.assign(d, { roam: q.spots.map((s) => at(s.x, s.z, s.ry)), wait: [q.spots[0].sec * 0.5, q.spots[0].sec * 0.7] });
  if (q.id === 'technician') d.lines = ['ששש… כשהנורה אדומה, מדברים בעיניים.', 'המוזיקה בשקט, מרדכי ברור. זה כל הסוד.'];
  if (q.id === 'librarian') d.lines = ['כל תקליט חוזר למקום שלו. גם זה שנעלם מלפני שנתיים.', 'פה מדברים בלחש. התקליטים ישנים.'];
  if (q.id === 'storeman') d.lines = ['את הרמקולים של המקהלה אל תזיז בלי לשאול. טוב, אפשר לשאול.', 'כבל מגולגל נכון לא נקשר. כבל לא נכון — קפטן נחום מקנא.'];
  if (q.id === 'operator') d.lines = ['נכנסים לתא, מדברים ברור, ולא נושפים לתוך המיקרופון.'];
  return d;
});

// ---------- מה שזז ----------
function sync(R, dt) {
  const A = R.rad, t = R.t(), P = R.props, s = audioState(R), where = L.hostWhere(A.st, activeId(R));
  const lamp = L.lampTrack(A.lamp, L.lamp(A.st, s), t);
  if (!A.lamp || lamp.on !== A.lamp.on) { R.redraw('onair'); R.redraw('now'); R.redraw('vu'); R.redraw('ticker'); }
  A.lamp = lamp; A.view = L.nowView(lamp, s, where === 'away');
  if (A.view.title !== A.title) { A.title = A.view.title; R.redraw('now'); }
  // מסכים שרואים מרחוק (הנורה): הערכה לא מציירת שוב מעבר ל-14 מ', לכן "מקרבים" אותם אל יוסף
  for (const d of A.far) { d.x = R.st.x; d.z = R.st.z; }
  // מרדכי: מדבר רק בשידור אמיתי (או כשהוא עונה לאורח), ואחרת מסדר דפים
  const M = R.people.get('mordechai');
  if (M) {
    R.people.hide(M, where !== 'in');
    const pose = A.guestTalk > t ? 'talk' : L.hostPose(lamp.on, A.sense.voice);
    if (pose !== A.pose) { A.pose = pose; M.act = pose === 'papers' ? 'type' : 'sit'; R.people.talk(M, pose === 'talk'); }
  }
  if (P.hostPapers) {
    const sorting = A.pose === 'papers' && where === 'in', k = (t % 4.2) / 4.2, lift = sorting && k < 0.55 ? Math.abs(Math.sin(k * 22)) * 0.035 : 0;
    P.hostPapers.rotation.x = sorting && k < 0.6 ? -0.22 : -Math.PI / 2 + 0.02; P.hostPapers.position.y = A.papersY + lift;
  }
  // הילד מנופף אל הזכוכית
  const kid = R.people.get('child'); if (kid) { const w = !kid.path; if (kid.anim.waving() !== w) kid.anim.wave(w); }
  // סלילים, תקליט, רמקול, דלת המשא
  if (A.reels) A.run += dt; if (A.st.rec.phase === 'rec' || A.st.rec.phase === 'play') A.recRun += dt;
  for (const [id, a] of [['reel0', L.reelAngle(A.run, false)], ['reel1', L.reelAngle(A.run, true)], ['rec0', L.reelAngle(A.recRun, false)], ['rec1', L.reelAngle(A.recRun, true)]]) if (P[id]) P[id].rotation.z = a;
  if (P.disc && A.spin > t) P.disc.rotation.y += dt * 3.5;
  if (P.cone) P.cone.position.z = A.coneZ + L.coneAt(A.tap ? t - A.tap.t : -1, A.tap ? A.tap.n : 0);
  if (P.cargoDoor) P.cargoDoor.position.y = L.cargoAt(A.cargo.open, t - A.cargo.t) * 2.35;
  // יוסף הועבר מהמבנה בלי יציאה (קפיצה במפה, סצנה): הרדיו של החדר לא נשאר דולק
  const pp = R.call('player', 'position'); if (pp && A.door) { const near = Math.hypot(pp.x - A.door.x, pp.z - A.door.z) < 8; if (near !== A.radio) roomRadio(R, near); }
  A.tune = !!au(R)?.roomRadio && s.station !== L.SID;
  const gone = L.choirSpeakers(prog(R)) ? A.speakersHidden : 2;
  for (let i = 0; i < 2; i++) { const o = P['spk_choir_' + (i + 1)]; if (o) o.scale.setScalar(i < gone ? 0.0001 : 1); }
}

/** המבואה: מיקרופון ענק על במה, גלי קול על הקיר, תקליט משובץ ברצפה, ספות ועמודי רמקולים (r9-inside) */
function hallExtras(K) {
  const PI = Math.PI, G = m('metal', '#d0a24a', { gloss: 0.8 }), D = m('flat', '#23282e', { gloss: 0.5 }), S = m('metal', '#c3cbd0', { gloss: 0.8 }), T = m('flat', '#2f6674', { gloss: 0.4 }), X = 8.9, Z = -6.4;
  K.put([X, Z, 0], 0, 0, 0, (g) => { for (const [r, c] of [[1.75, '#23282e'], [1.6, '#39414a'], [1.45, '#23282e'], [1.3, '#39414a'], [1.15, '#23282e']]) g.cyl(0, 0.004 + (1.8 - r) * 0.012, 0, r, r, 0.004, m('flat', c, { gloss: 0.6 }), 40); });
  K.put([X, Z, 0], 1.5, 1.5, 2.5, (g) => { g.cyl(0, 0, 0, 0.7, 0.66, 0.3, T, 32); g.cyl(0, 0.3, 0, 0.67, 0.67, 0.04, G, 32); g.cyl(0, 0.34, 0, 0.1, 0.08, 0.75, S, 16); for (const s of [-1, 1]) { g.rod([0, 1.05, 0], [s * 0.42, 1.2, 0], 0.045, S, 8); g.rod([s * 0.42, 1.2, 0], [s * 0.42, 1.75, 0], 0.045, S, 8); } g.cyl(0, 1.25, 0, 0.32, 0.36, 0.22, S, 24, { bottom: true }); g.cyl(0, 1.47, 0, 0.36, 0.36, 0.5, D, 24); for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI; g.rod([Math.cos(a) * 0.37, 1.45, Math.sin(a) * 0.37], [Math.cos(a) * 0.37, 1.98, Math.sin(a) * 0.37], 0.022, S, 6); } g.cyl(0, 1.68, 0, 0.385, 0.385, 0.06, G, 24, { bottom: true }); g.ball(0, 1.97, 0, 0.365, 0.33, 0.365, S, 22, 12); for (const q of [0, PI / 3, 2 * PI / 3]) { let p = null; for (let i = 0; i <= 12; i++) { const t = (i / 12) * PI, v = [Math.cos(t) * Math.cos(q) * 0.375, 1.97 + Math.sin(t) * 0.34, Math.cos(t) * Math.sin(q) * 0.375]; if (p) g.rod(p, v, 0.02, D, 5); p = v; } } });
  K.put(K.wall('e', 7.4, 0.05), 0, 0, 0, (g) => { for (let i = 0; i < 22; i++) { const h = 0.25 + Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37)) * 1.15; g.box(-1.5 + i * 0.143, 2.15 - h / 2, 0, 0.085, h, 0.05, i % 3 ? G : m('flat', '#f07a4a', { gloss: 0.4 }), { bottom: true, bev: 0.01 }); } });
  for (const x of [3.6, 13.2]) K.put([x, -8.7, PI], 0.7, 0.55, 1.75, (g) => { g.box(0, 0, 0, 0.66, 1.7, 0.5, m('veneer', '#6b4326'), { bev: 0.03 }); for (const [y, r] of [[0.42, 0.24], [1.0, 0.24], [1.45, 0.12]]) { g.rod([0, y, -0.25], [0, y, -0.275], r, D, 24); g.rod([0, y, -0.275], [0, y, -0.29], r * 0.45, G, 18); } });
}
export default (place) => {
  const far = [];
  const furnish = furnisher(D.ITEMS, DRAW, D.ROOMS, { after: AFTER });
  { const f = furnish.lobby; furnish.lobby = (K, R) => { f(K, R); hallExtras(K); }; } // r9-inside
  for (const id in furnish) { const f = furnish[id]; furnish[id] = (K, R) => { K.far = far; f(K, R); }; }
  return {
    style: 'office',
    storeys: toStoreys(D, { levels: [{ id: 'g', y: 0, h: 3.6 }], style: roomStyles(), door: DOORS, skip: ['cargo'] }),
    furnish, people: PEOPLE, actions: ACTIONS,
    start(R) {
      inside = true;
      R.rad = { st: L.load(R.mem.state), sense: L.senseNew(), lamp: null, pose: null, mix: L.mixNew(), desk: 0, reels: true, run: 0, recRun: 0, spin: 0, tap: null, cargo: { open: false, t: -10 }, speakersHidden: 0, far, papersY: 0.775, coneZ: R.props.cone ? R.props.cone.position.z : 0 };
      const shots = R.call('missions', 'photosDone'); if (Array.isArray(shots) && shots.length) { R.rad.st.save.photos = [...new Set([...R.rad.st.save.photos, ...shots])].filter((id) => T.PHOTOS.some((p) => p.id === id)); keep(R); } // צילומים שיוסף עשה למרדכי עולים לקיר
      const pp = R.call('player', 'position'); R.rad.door = pp ? { x: pp.x, z: pp.z } : null; roomRadio(R, true);
      R.rad.off = EVENTS.map((ev) => R.ctx.on(ev, (p) => { if (R.rad) R.rad.sense = L.sense(R.rad.sense, ev, p); }));
      R.rad.off.push(R.ctx.on('core:loaded', () => { roomRadio(R, false); if (R.rad) R.rad.door = null; }));
      R.anchor = (id) => {
        const a = D.ANCHORS[id]; if (!a) return null; const p = pt(a.x, a.z, a.ry);
        return { ...p, y: a.y || 0, storey: 0, room: a.room, seat: a.seat || null, stand: a.stand ? pt(a.stand.x, a.stand.z) : null, items: a.items || null, world: { x: place.x + p.x, y: place.y + (a.y || 0), z: place.z + p.z, heading: p.yaw } };
      };
      R.command = (id, value) => {
        if (id === 'speakers_hidden') { if (!Number.isFinite(value)) return false; R.rad.speakersHidden = Math.max(0, Math.min(2, Math.round(value))); }
        else { const n = L.command(R.rad.st, id, value, R.t()); if (n === R.rad.st) return false; R.rad.st = n; }
        sync(R, 0); R.redraw('onair'); R.redraw('phones'); return true;
      };
      sync(R, 0);
    },
    step(R, dt) {
      const A = R.rad; if (!A) return;
      watchSheet(R); sheetStep(R, false);
      const ph = A.st.rec.phase; A.st.rec = L.recStep(A.st.rec, R.t());
      if (A.st.rec.phase !== ph) { R.redraw('rec'); if (A.st.rec.phase === 'rec') R.sfx('uiClick', { volume: 0.6 }); }
      if (A.st.rec.phase === 'review' && ph !== 'review') R.after(0.6, () => { if (A.st.rec.phase === 'review') { closeSheet(R); review(R); } });
      const air = L.airStep(A.st, R.ctx.clock.t, { speaking: speaking(R.ctx), core: coreMode(R.ctx) });
      if (air.air) { A.st = air.st; keep(R); R.redraw('cards'); announce(R.ctx, air.air); }
      sync(R, dt);
    },
    stop(R) {
      roomRadio(R, false); inside = false; if (!R.rad) return;
      for (const off of R.rad.off) if (typeof off === 'function') off();
      if (R._sheet) R._sheet.close(true);
      R.rad.st = L.leave(R.rad.st); keep(R); if (R.rad.st.save.queue.length) watchOutside(R.ctx, R.mem);
    },
  };
};

// חדרי הבריחה כמשימות צד (הבעלים, 31.12): סמן במפה, דמות שמזמינה, שורה ב"צוות טורבו", ואותו מסך סיום. החדרים עצמם: systems/escape/*.def.js,
// והכול כאן נקרא מהשדה side שלהם:
//   side: {
//     after: ['m30'],                    // רשות: נפתח אחרי המשימות האלה (ברירת המחדל: m01, המשימה הראשונה). עד אז אין סמן, אין הזמנה, והשורה ברשימה לא מופיעה
//     at: { x, z, h },                   // רשות: הסמן. בלי — הדלת של place.id (המבנה בערכת החדרים). h — לאן הדמות מסתכלת
//     off: [3, 0],                       // רשות: איפה הדמות עומדת ביחס לדלת, [ימינה, קדימה אל הדלת] במטרים
//     who: { name: 'לוי', look: {…} }    // הדמות: מראה כמו ב-npc_looks.json, ועומדת ליד הסמן. או:
//          { name, inside: 'station_center', person: 'oldcond' },   // דמות שכבר עומדת בתוך מבנה: F לידה פותח את ההזמנה
//     lines: ['שורה', 'שורה'],           // שתי שורות. אפשר גם { id, text } כשיש הקלטה
//     back: 'שורה אחת',                  // כשחוזרים לחדר שעצרו באמצע
//     sms: 'הזמנה אחת קצרה בטלפון',
//     pay: 2500,                         // כמה החדר משלם בפעם הראשונה (החדר משלם, כאן רק מראים במסך הסיום). או state().paid
//   }
// המצב (באמצע, הושלם, כוכבים) נקרא תמיד מ-state() של החדר, ולכן לא משנה אם נכנסו מהדמות, מהמפה, מהטלפון או מהתפריט.
import { oneVoice } from '../../../shared/onevoice.js';
import { ESCAPE_ROOMS, escapeRoom, roomsApi, shutWhy } from '../../escape/rooms.js';

const PRE = 'esc_', SHOW = 80, HIDE = 110, NEAR = 2.5, CALL = 150, ASK = 'side:esc:', DIFF = ['', 'קל', 'בינוני', 'מאתגר'];
const afterOf = (r) => r.side.after || ['m01']; // במשימה הראשונה יש רק סמן אחד במפה. מהתפריט ומהטלפון ("חדרי בריחה") נכנסים מההתחלה
export const HANDLERS = { escape_room: { tick: () => 'hold' } }; // השלב עצמו קורה בחדר; המנוע לא מריץ אותו

export function createEscapeSides(E, h) {
  // h: { ctx, isDone(id), finish(def, pay, quiet), calm(), active(), told(key), tell(key), refresh() }
  const { ctx } = h, call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const defs = ESCAPE_ROOMS.filter((r) => r.side).map((r) => ({ id: PRE + r.id, escape: r.id, kind: 'side', title: r.name, chapter: 0, giver: null, start: { after: afterOf(r) }, steps: [{ id: PRE + r.id + '.s1', type: 'escape_room', objective: r.name }], reward: {}, done: [] }));
  const V = oneVoice(call), S = { npc: null, talk: null, prompt: '', wins: new Map(), t: 0, out: 0, hooks: new Map(), pick: null };
  const roomOf = (d) => escapeRoom(d.escape), stOf = (r) => { try { return r.state(ctx) || {}; } catch { return {}; } };
  const open = (r) => afterOf(r).every((m) => h.isDone(m));
  const spotC = new Map();
  /** הסמן והמקום של הדמות: { x, z, h, px, pz } */
  function spot(r) {
    if (spotC.has(r.id)) return spotC.get(r.id); const s = r.side; let at = s.at;
    if (!at) { const RM = roomsApi(ctx), d = RM && RM.door(r.place.id); if (!d) return null; at = { x: d.x, z: d.z, h: d.heading || 0 }; }
    const hd = at.h || 0, [a, b] = s.off || [0, 0], q = { x: at.x, z: at.z, h: hd, px: at.x + Math.cos(hd) * a + Math.sin(hd) * b, pz: at.z + Math.sin(hd) * a - Math.cos(hd) * b }; spotC.set(r.id, q); return q;
  }
  const inside = () => { const RM = roomsApi(ctx); return !!(RM && RM.state && RM.state() !== 'out'); };

  // ---------- הסמנים ----------
  function offers() {
    const out = [];
    for (const d of defs) { const r = roomOf(d); if (!open(r) || h.isDone(d.id)) continue; const q = spot(r); if (!q) continue; out.push({ id: d.id, kind: 'side', def: d, at: { x: q.x, z: q.z }, resume: !!stOf(r).run, icon: r.side.icon || 'key', color: r.color ? r.color[1] : '#f0b43c' }); }
    return out;
  }
  /** לרשימה בטלפון: כל החדרים הפתוחים, גם מי שהושלם */
  function list() {
    return defs.filter((d) => open(roomOf(d))).map((d) => { const r = roomOf(d), st = stOf(r), q = spot(r); return { id: d.id, room: r.id, name: r.name, near: r.place && r.place.near, diff: r.diff, level: DIFF[r.diff] || '', color: r.color, run: st.run || null, best: st.best || null, wins: st.wins || 0, x: q ? q.x : null, z: q ? q.z : null }; });
  }

  // ---------- ההזמנה: שורות, ואז להיכנס או לא ----------
  function begin(r, from = {}) {
    if (S.talk) return true; const st = stOf(r), why = shutWhy(ctx, r); if (why && !from.R) { call('ui', 'toast', why, { icon: 'lock', kind: 'warn', ms: 4200 }); return false; }
    const L = [].concat(st.run ? r.side.back || [] : from.quick ? [] : r.side.lines || []).map((q) => (typeof q === 'string' ? { text: q } : q));
    S.talk = { r, st, L, i: -1, t: 0, ...from }; if (from.R) from.R.locked = true; prompt(null); next(); return true;
  }
  function next() {
    const T = S.talk; if (!T) return; const q = T.L[++T.i];
    if (!q) { ask(); return; }
    T.t = Math.max(2.8, q.text.length / 13); const who = T.r.side.who || {};
    if (!V.say(who.name || 'client', q.text, q.id, { kind: 'scene' })) call('ui', 'subtitle', who.name || null, q.text, T.t * 1000);
    if (T.P && T.P.anim) { T.P.anim.talk(true); T.P.talkT = T.t; T.P.faceT = T.R ? { x: T.R.st.x, z: T.R.st.z } : null; } else if (S.npc) call('npc', 'talk', S.npc.id, true);
  }
  function quiet() { if (S.npc) call('npc', 'talk', S.npc.id, false); }
  function ask() {
    const T = S.talk, r = T.r; quiet(); T.asked = true; T.t = 26;
    call('ui', 'choice', ASK + r.id, `${r.name} · חדר בריחה ${DIFF[r.diff] || ''}`, [{ id: 'go', label: T.st.run ? 'להמשיך' : 'להיכנס' }, { id: 'no', label: 'לא עכשיו' }], { shop: null });
  }
  function end() { const T = S.talk; S.talk = null; quiet(); V.stop(); if (T && T.R) T.R.locked = false; S.cool = 1.2; }
  ctx.on('ui:choice', (e) => {
    if (!e || !S.talk || e.id !== ASK + S.talk.r.id) return; const T = S.talk, r = T.r, go = e.choice === 'go' || e.choice === 0 || e.index === 0; end(); if (!go) return;
    if (T.st.run) enter(r, {}); else if (r.modes && r.modes.length > 1) call('ui', 'escapeHall', { pick: r.id, modes: true }); else enter(r, { fresh: true });
  });
  async function enter(r, o) {
    const why = shutWhy(ctx, r); const res = why || (await r.start(ctx, o).catch((e) => { ctx.warn('חדר בריחה: ' + (e && e.message)); return 'הכניסה לא הצליחה. אפשר לנסות שוב.'; }));
    if (res !== true) call('ui', 'toast', typeof res === 'string' && res ? res : 'אי אפשר להיכנס עכשיו', { icon: 'lock', kind: 'warn', ms: 4200 });
  }

  // ---------- הדמות ליד הסמן ----------
  const prompt = (p) => { const k = p ? p.text + (p.sub || '') : ''; if (k === S.prompt) return; S.prompt = k; call('ui', 'prompt', p ? { keys: ['F'], ...p } : null); };
  function leaveNpc() { if (S.npc) { call('npc', 'despawn', S.npc.id); S.npc = null; prompt(null); } }
  const sub = (r, st) => (st.run ? 'להמשיך: ' + r.name : `חדר בריחה · ${DIFF[r.diff] || ''}`);
  function people(p) {
    let best = null, bd = SHOW; for (const d of defs) { const r = roomOf(d), w = r.side.who; if (!w || !w.look || !open(r)) continue; const q = spot(r); if (!q) continue; const x = Math.hypot(p.x - q.px, p.z - q.pz); if (x < (S.npc && S.npc.r === r ? HIDE : bd)) { bd = x; best = r; } }
    if (S.npc && S.npc.r !== best) leaveNpc();
    if (!S.npc && best) { const q = spot(best), id = 'esc_' + best.id, w = best.side.who; if (call('npc', 'spawn', id, { x: q.px, z: q.pz, y: w.y, heading: q.h + Math.PI + (w.turn || 0), state: 'stand', look: { name: w.name, ...w.look } })) S.npc = { r: best, id, x: q.px, z: q.pz, wave: 0 }; }
  }
  function near(dt, p) {
    const n = S.npc; if (!n || S.talk) return; const d = Math.hypot(p.x - n.x, p.z - n.z), foot = !p.vid;
    if (d < 30) call('npc', 'lookAt', n.id, p.x, null, p.z);
    if ((n.wave -= dt) <= 0 && d < 40 && d > 5) { n.wave = 9; call('npc', 'wave', n.id, true); n.off = 2.2; } if (n.off > 0 && (n.off -= dt) <= 0) call('npc', 'wave', n.id, false);
    if (S.cool > 0 || !foot || d > NEAR || h.active() || inside() || call('ui', 'isOpen')) { prompt(null); return; }
    const st = stOf(n.r); prompt({ text: 'לדבר עם ' + (n.r.side.who.name || 'האיש'), sub: sub(n.r, st) });
    if (ctx.input.pressed('action')) { ctx.input.consume('action'); begin(n.r, st.wins ? { quick: true } : {}); }
  }
  // דמות שכבר עומדת בתוך מבנה (הסדרן בתחנה): F לידה פותח את ההזמנה, ואחרי שהחדר הושלם היא חוזרת למשפטים שלה
  function hookIn() {
    const RM = roomsApi(ctx); if (!RM || !RM.onEnter) return;
    for (const d of defs) { const r = roomOf(d), w = r.side.who; if (!w || !w.inside || S.hooks.has(r.id)) continue;
      S.hooks.set(r.id, RM.onEnter(w.inside, (R) => { let n = 0; const tie = () => { const P = R.people && R.people.get(w.person); if (!P) { if (n++ < 40) R.after(0.5, tie); return; } P.d.ask = () => { const st = stOf(r); return !open(r) || st.wins || h.active() ? false : begin(r, { R, P }); }; }; tie(); })); }
  }

  // ---------- סיום: מכל כניסה שהיא, פעם אחת ----------
  function wins() {
    if (!roomsApi(ctx)) return; const ESCw = inside();
    for (const d of defs) { const r = roomOf(d), w = stOf(r).wins || 0, was = S.wins.get(r.id); if (was === undefined) { S.wins.set(r.id, w); if (w && !h.isDone(d.id)) h.finish(d, 0, true); continue; } // שמירה מלפני החיבור הזה: נספר בשקט
      if (!w || h.isDone(d.id)) { if (w !== was) S.wins.set(r.id, w); continue; }
      if (ESCw || h.calm()) { S.out = 0; return; } if ((S.out += 0.5) < 1.5) return; S.out = 0; S.wins.set(r.id, w); h.finish(d, stOf(r).paid || r.side.pay || 0, false); return; }
  }
  // הזמנה אחת בטלפון, כשעוברים ליד המקום בפעם הראשונה
  function invite(p) {
    if (inside() || h.active() || h.calm()) return;
    for (const d of defs) { const r = roomOf(d); if (!r.side.sms || h.told(d.id) || !open(r) || h.isDone(d.id)) continue; const q = spot(r); if (!q || Math.hypot(p.x - q.x, p.z - q.z) > CALL) continue; h.tell(d.id); if (!stOf(r).run) call('ui', 'phoneMessage', (r.side.who && r.side.who.name) || 'חדרי בריחה', r.side.sms, { app: 'messages' }); return; }
  }

  return {
    defs, offers, list, spot: (id) => { const r = escapeRoom(id); return r ? spot(r) : null; }, isMine: (id) => String(id).startsWith(PRE) && defs.some((d) => d.id === id),
    /** G ליד הסמן, או "להיכנס" מהרשימה בטלפון */
    start(id, o = {}) { const d = defs.find((q) => q.id === id); return d ? begin(roomOf(d), { quick: true, ...o }) : false; },
    tick(dt) {
      if (S.cool > 0) S.cool -= dt; const p = E.pos(); if (!p) return;
      if (S.talk) { const T = S.talk; T.t -= dt; if (T.R && T.R.st && !inside()) { end(); return; } if (T.asked) { if (T.t <= 0) end(); return; } if (ctx.input.pressed('action')) { ctx.input.consume('action'); T.t = 0; V.stop(); } if (T.t <= 0 && (T.t < -12 || !V.on())) next(); return; }
      near(dt, p); if ((S.t += dt) < 0.5) return; S.t = 0; hookIn(); if (!inside()) people(p); else leaveNpc(); wins(); invite(p);
    },
    reset() { S.wins.clear(); S.talk = null; S.out = 0; leaveNpc(); prompt(null); },
    state: () => ({ npc: S.npc && { id: S.npc.id, x: S.npc.x, z: S.npc.z }, talk: S.talk && { room: S.talk.r.id, i: S.talk.i, asked: !!S.talk.asked }, prompt: S.prompt }),
  };
}

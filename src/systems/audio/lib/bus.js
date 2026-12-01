/* ===== src/systems/audio/lib/bus.js — עותק של quarry/audio/bus.js (בלי שינויים). ===== */
/* ===== quarry/audio/bus.js — TCAUDIO: נקודת חיבור אחת לעוצמות של כל המשחק (טורבו סיטי 3D, סבב 1) =====
   המקור (קריאה בלבד): 074za_tcaudio.js. אותם ארבעה ערוצים, אותה עקומה (v^1.6), אותן ברירות מחדל ואותה התנהגות.
   השינויים: createAudioBus(ctx, opt) — ההקשר המשותף האחד הוא פרמטר (לא נוצר כאן); בלי החיבורים לעולם הישן (TCSND, ‏TCVOICE, ‏speechSynthesis —
   PLAN סעיף 11: לא משתמשים בקול הדפדפן). השמירה — opt.storage (ברירת מחדל: localStorage, מפתח 'tc3dAudio'; null — בלי שמירה).
   השרשרת: bus.music / bus.voice / bus.sfx → bus.master → opt.dest (ברירת מחדל ctx.destination).
   השימוש:
     const ctx = new AudioContext();            // אחד לכל המשחק — נוצר בלחיצה הראשונה של השחקן (מדיניות הדפדפן)
     const A = createAudioBus(ctx);             // A.bus.sfx → createSfx(ctx, {dest: A.bus.sfx}); ‏A.bus.music → createComposer(ctx, {dest: A.bus.music})
     A.set('music', .5); A.setMute(true); A.on(st => …); A.unlock() (בכל לחיצה — מחזיר את ההקשר אם הדפדפן השהה) ===== */
export const CH = ['master', 'music', 'voice', 'sfx'];
export const DEF = { master: .8, music: .8, voice: 1, sfx: .85 };
export function createAudioBus(ctx, opt) {
  opt = opt || {};
  const KEY = opt.key || 'tc3dAudio', store = opt.storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : opt.storage;
  const st = { lv: { ...DEF }, mute: false, fns: [], err: null, sets: 0 };
  const cl = v => Math.max(0, Math.min(1, +v || 0)), curve = v => Math.pow(cl(v), 1.6);
  try { const q = store && JSON.parse(store.getItem(KEY) || 'null'); if (q && q.lv) { for (const c of CH) if (Number.isFinite(+q.lv[c])) st.lv[c] = cl(q.lv[c]); st.mute = !!q.mute } } catch (e) { }
  function keep() { try { store && store.setItem(KEY, JSON.stringify({ v: 1, lv: st.lv, mute: st.mute })) } catch (e) { } }
  /** העוצמה של צליל בערוץ ch (כללי × ערוץ, 0 בהשתקה) — לכל מה שאינו עובר דרך הערוצים */
  function level(ch) { if (st.mute) return 0; const m = curve(st.lv.master); return (!ch || ch === 'master') ? m : m * curve(st.lv[ch] ?? 1) }
  const B = { master: ctx.createGain(), music: ctx.createGain(), voice: ctx.createGain(), sfx: ctx.createGain() };
  B.master.connect(opt.dest || ctx.destination); for (const k of ['music', 'voice', 'sfx']) B[k].connect(B.master);
  function tune(now) { const t = ctx.currentTime, s = (g, v) => { if (now) g.gain.value = v; else g.gain.setTargetAtTime(v, t, .03) };
    s(B.master, st.mute ? 0 : curve(st.lv.master)); for (const k of ['music', 'voice', 'sfx']) s(B[k], curve(st.lv[k])) }
  tune(true);
  function apply() { try { tune(false) } catch (e) { st.err = String(e && e.message || e) } for (const f of st.fns) try { f(st) } catch (e) { } }
  function set(ch, v) { if (!CH.includes(ch)) return false; st.lv[ch] = cl(v); st.sets++; keep(); apply(); return true }
  function setAll(o) { if (o && o.lv) for (const c of CH) if (Number.isFinite(+o.lv[c])) st.lv[c] = cl(o.lv[c]); if (o && 'mute' in o) st.mute = !!o.mute; keep(); apply() }
  function setMute(m) { st.mute = !!m; keep(); apply() }
  function reset() { st.lv = { ...DEF }; st.mute = false; keep(); apply() }
  function unlock() { if (ctx.state === 'suspended') try { ctx.resume() } catch (e) { } }
  return { CH, DEF, st, ctx, bus: B, level, get: ch => st.lv[ch], set, setAll, setMute, reset, unlock, curve, on: fn => st.fns.push(fn),
    get mute() { return st.mute }, input: ch => B[ch] || B.sfx, save: () => ({ v: 1, lv: { ...st.lv }, mute: st.mute }), load: o => setAll(o) };
}

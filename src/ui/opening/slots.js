// שלוש משבצות שמירה. השמירה עצמה — של core (save/load/hasSave עם שם משבצת: slot1..slot3).
// כאן: התיאור של כל משבצת (פרק + מקום + זמן משחק), המשבצת הפעילה, וזמן המשחק המצטבר.
// השמירה האוטומטית של core נכתבת ל-'auto' — כשיש משבצת פעילה, מעתיקים אותה גם אליה (core:saved {slot:'auto'} → save(active)).
export const SLOTS = ['slot1', 'slot2', 'slot3'];
const KEY = 'opening.slots';

/** השמירה ש"המשך" יטען, עוד לפני שהמערכות עלו (מסך הטעינה): { slot, place, chapter } או null. אותו כלל כמו latest() */
export function latestSave(storage, has) {
  const M = storage.get(KEY, null) || {};
  let best = null, bt = -1;
  for (const s of SLOTS) { const t = (M[s] && M[s].at) || 0; if (has(s) && t > bt) { bt = t; best = s; } }
  if (!best) return has('auto') ? { slot: 'auto', place: '', chapter: 0 } : null;
  return { slot: best, place: (M[best] && M[best].place) || '', chapter: (M[best] && M[best].chapter) || 0 };
}

export function createSlots(U) {
  const ctx = U.ctx;
  let chapters = [];
  let guard = false;
  const read = () => { try { return ctx.storage.get(KEY) || {}; } catch { return {}; } };
  const write = (m) => { try { ctx.storage.set(KEY, m); } catch { /* */ } };
  let M = read();
  const play = { sec: 0 }; // זמן המשחק של המשבצת הפעילה (שניות אמיתיות במצב play)
  if (M.active && M[M.active]) play.sec = M[M.active].playSec || 0;

  ctx.data.json('story/chapters.json').then((d) => { chapters = (d && d.chapters) || (Array.isArray(d) ? d : []); }).catch(() => {});

  const fmtPlay = (sec) => {
    const m = Math.floor((sec || 0) / 60);
    const h = Math.floor(m / 60);
    return h > 0 ? `${h}:${String(m % 60).padStart(2, '0')} שע׳` : `${m} דק׳`;
  };
  function chapterInfo() {
    const pr = U.api('missions', 'progress') || {};
    const n = pr.chapter || 1;
    const c = chapters.find((x) => x.num === n || x.chapter === n || x.id === n);
    return { chapter: n, chapterTitle: (c && (c.name || c.title)) || '' };
  }
  function placeName() {
    const p = U.api('player', 'position');
    if (!p || !Number.isFinite(p.x)) return 'טורבו סיטי';
    let best = null, bd = 260;
    for (const q of U.api('world', 'pois') || []) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd && q.name) { bd = d; best = q; }
    }
    if (best) return best.name;
    const d = U.api('world', 'district', p.x, p.z);
    return (d && d.name) || 'טורבו סיטי';
  }
  function stamp(slot) {
    M = read();
    M[slot] = { ...chapterInfo(), place: placeName(), playSec: Math.round(play.sec), at: Date.now() };
    write(M);
  }

  const api = {
    has: (slot) => !!U.api('core', 'hasSave', slot),
    meta: (slot) => (read()[slot] || null),
    active: () => read().active || null,
    setActive(slot, { reset = false } = {}) {
      M = read();
      M.active = slot;
      if (reset) { play.sec = 0; delete M[slot]; } else play.sec = (M[slot] && M[slot].playSec) || 0;
      write(M);
    },
    // שם השמירה: "פרק 1 · ברוך הבא — הטרמינל · 12 דק׳"
    label(slot) {
      const m = api.meta(slot);
      if (!m) return api.has(slot) ? 'משחק שמור' : 'ריק';
      return `פרק ${m.chapter}${m.chapterTitle ? ' · ' + m.chapterTitle : ''} — ${m.place} · ${fmtPlay(m.playSec)}`;
    },
    parts(slot) {
      const m = api.meta(slot);
      return m ? { chapter: `פרק ${m.chapter}${m.chapterTitle ? ' · ' + m.chapterTitle : ''}`, place: m.place, time: fmtPlay(m.playSec), at: m.at } : null;
    },
    list: () => SLOTS.map((s) => ({ slot: s, used: api.has(s), label: api.label(s), parts: api.parts(s) })),
    // המשבצת האחרונה ששיחקו בה (לפי זמן השמירה). שמירה ישנה רק ב-'auto' (לפני המשבצות) — נחשבת slot1
    latest() {
      let best = null, bt = -1;
      for (const s of SLOTS) {
        if (!api.has(s)) continue;
        const t = (api.meta(s) || {}).at || 0;
        if (t > bt) { bt = t; best = s; }
      }
      if (!best && api.has('auto')) return 'auto';
      return best;
    },
    firstEmpty: () => SLOTS.find((s) => !api.has(s)) || null,
    save(slot) {
      slot = slot || api.active();
      if (!slot) return false;
      guard = true;
      let ok = false;
      try { ok = !!U.api('core', 'save', slot); } finally { guard = false; }
      if (ok) stamp(slot);
      return ok;
    },
    load(slot) {
      if (slot === 'auto') {
        const ok = !!U.api('core', 'load', 'auto');
        if (ok) { api.setActive('slot1'); api.save('slot1'); }
        return ok;
      }
      // המשבצת הפעילה היא עותק של האוטומטית. אם ההעתקה האחרונה לא נכנסה (אין מקום) — האוטומטית חדשה יותר, והיא הנכונה
      const S = ctx.engine.save, a = S.info('auto'), b = S.info(slot);
      const from = slot === api.active() && a && b && a.at > b.at + 1000 ? 'auto' : slot;
      const ok = !!U.api('core', 'load', from);
      if (ok) api.setActive(slot);
      return ok;
    },
    tick(dt) { play.sec += dt; },
    playSec: () => play.sec,
    fmtPlay,
    // טעינה של משבצת מהטלפון — מעכשיו היא הפעילה (אחרת השמירה האוטומטית הבאה דורסת את המשחק של המשבצת הקודמת)
    onCoreLoaded(e) { if (e && SLOTS.includes(e.slot) && e.slot !== api.active()) api.setActive(e.slot); },
    onCoreSaved(e) {
      if (guard || !e) return;
      const a = api.active();
      if (e.slot === 'auto' && a) { if (ctx.engine.save.copy('auto', a)) stamp(a); }
      else if (SLOTS.includes(e.slot)) stamp(e.slot);
    },
  };
  return api;
}

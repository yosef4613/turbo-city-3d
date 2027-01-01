// שמירת המשחק: אוסף save() מכל מערכת + השעון, ושומר ב-localStorage תחת 'save.<slot>'.
// מבנה: { v, at, clock, systems: { <id>: <slice> } }.
//
// עמידות (סבב 4, w61-save):
// · לכל משבצת גיבוי — 'save.<slot>.bak' (השמירה הקודמת התקינה). שמירה פגומה (JSON חתוך) → נטען הגיבוי, ואם אין — ל-'auto'
//   המשבצת החדשה ביותר. הקובץ הפגום נשמר בצד ('save.<slot>.bad') ולא נדרס, והשחקן מקבל הודעה (core:save-notice).
// · אין מקום (מכסה): מוותרים על הגיבויים ומנסים שוב; לא הצליח — השמירה הקודמת נשארת בדיסק, והשחקן יודע.
// · מערכת שהחזירה שגיאה ב-save או עברה לגיבוי — החלק הקודם שלה נשמר (לא נמחקת התקדמות בגלל תקלה).
// · לפני טעינה תוך כדי משחק — יוצאים מכל מצב זמני (פנים, רכבל, שיחה, תצוגה במוסך): leaveAll.
// · migrate — שמירות ישנות (עד v2.0.4): הרכב היה רק ב-systems.vehicles.list, בלי צבע/נזק אצל השחקן.
// אירועים: 'core:saved' {slot} · 'core:loaded' {slot} · 'core:save-failed' {slot, reason:'quota'|'write'} · 'core:save-notice' {kind, slot, text}
export const SAVE_VERSION = 1;
const SLOTS = ['slot1', 'slot2', 'slot3'];
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const isEmpty = (o) => o == null || (isObj(o) && !Object.keys(o).length);

// מחרוזת → {data, state}: 'missing' | 'ok' | 'corrupt'
export function parseSave(raw) {
  if (raw == null || raw === '') return { state: 'missing', data: null };
  let d = null;
  try { d = JSON.parse(raw); } catch { return { state: 'corrupt', data: null }; }
  if (!isObj(d) || !isObj(d.systems)) return { state: 'corrupt', data: null };
  return { state: 'ok', data: migrate(d) };
}

function migrate(d) {
  const out = { v: SAVE_VERSION, at: Number.isFinite(d.at) ? d.at : 0, clock: isObj(d.clock) ? d.clock : null, systems: {} };
  for (const [id, s] of Object.entries(d.systems)) if (isObj(s)) out.systems[id] = s;
  const P = out.systems.player, vl = out.systems.vehicles && out.systems.vehicles.list;
  // עד v2.0.4 הרכב (צבע, נזק) נשמר רק אצל vehicles, שנטענת לפני השחקן — והשחקן קיבל תמיד מיניוואן
  if (P && !P.car && P.mode === 'drive') out.systems.player = { ...P, car: { type: P.vtype, ...(Array.isArray(vl) && isObj(vl[0]) ? vl[0] : {}) } };
  return out;
}

export function createSaveManager({ storage, systems, clock, bus }) {
  let suspended = false;
  const key = (slot) => 'save.' + slot;
  const read = (slot) => parseSave(storage.raw(key(slot)));
  const notices = [];
  function notice(kind, slot, text) {
    const n = { kind, slot, text };
    if (!notices.some((q) => q.text === text)) notices.push(n);
    bus.emit('core:save-notice', n);
  }
  const when = (at) => { try { return at ? new Date(at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; } catch { return ''; } };

  // המשבצת התקינה החדשה ביותר (חוץ מ-not)
  function newest(not) {
    let best = null;
    for (const s of ['auto', ...SLOTS]) {
      if (s === not) continue;
      const r = read(s);
      if (r.state === 'ok' && (!best || r.data.at > best.data.at)) best = { slot: s, data: r.data };
    }
    return best;
  }
  // מה נטען בפועל: {data, from: 'slot'|'bak'|שם משבצת, damaged}
  function resolve(slot) {
    const a = read(slot);
    if (a.state === 'ok') return { data: a.data, from: 'slot', damaged: false };
    const b = read(slot + '.bak');
    if (b.state === 'ok' && a.state === 'corrupt') return { data: b.data, from: 'bak', damaged: true };
    if (a.state === 'corrupt' && slot === 'auto') { const n = newest('auto'); if (n) return { data: n.data, from: n.slot, damaged: true }; }
    return { data: null, from: null, damaged: a.state === 'corrupt' };
  }

  // כתיבה עם גיבוי: הקודמת (אם תקינה) → bak. אין מקום → בלי גיבויים, ובסוף גם בלי 'bad'
  function write(slot, raw) {
    const prev = storage.raw(key(slot));
    const st = parseSave(prev).state;
    if (st === 'corrupt') storage.setRaw(key(slot) + '.bad', prev);
    else if (st === 'ok' && prev !== raw) storage.setRaw(key(slot) + '.bak', prev);
    if (storage.setRaw(key(slot), raw)) return true;
    for (const s of ['auto', ...SLOTS]) if (s !== slot) storage.remove(key(s) + '.bak');
    storage.remove(key(slot) + '.bad');
    if (storage.setRaw(key(slot), raw)) return true;
    // גם הגיבוי של המשבצת הזאת — רק אם הקודמת עצמה תקינה (אחרת הוא העותק היחיד)
    if (st === 'ok') { storage.remove(key(slot) + '.bak'); if (storage.setRaw(key(slot), raw)) return true; }
    return false;
  }

  // יציאה מכל מצב זמני — לפני שהמערכות נטענות (כל פנים מחזיר את המצלמה, השליטה והשכבה שלו)
  function leaveAll() {
    const A = (id) => systems.api(id);
    const t = (fn) => { try { return fn(); } catch { return null; } };
    t(() => { const H = A('home'); if (H.peeking && H.peeking()) H.endPeek(); if (H.inside()) H.exit(); });
    for (const get of [() => A('city').terminal(), () => A('city').mall(), () => A('city').skytower(), () => A('growth').interior()]) t(() => { const I = get(); if (I && I.inside && I.inside()) I.exit(); });
    t(() => { const C = A('city').cablecar(); if (C && C.riding()) C.abort('load'); });
    t(() => { const K = A('city').funpark(); if (K && K.riding()) K.abort('load'); });
    t(() => { const S = A('sky'); if (S.busy && S.busy()) S.abort('load'); });
    t(() => { const X = A('taxi'); if (X.busy && X.busy()) X.abort('load'); });
    t(() => { if (A('npc').conversing()) A('npc').converse(null); });
    t(() => A('economy').endPreview());
    t(() => A('ui').setGps(null)); // יעד שסומן במפה לפני הטעינה; היעד של המשימה שנטענה נקבע אחריה
  }

  function build(slot) {
    const got = systems.saveAll();
    const data = { v: SAVE_VERSION, at: Date.now(), clock: clock.save(), systems: got.slices };
    if (got.weak.length) {
      const prev = resolve(slot).data;
      if (prev) for (const id of got.weak) {
        const p = prev.systems[id], n = data.systems[id];
        if (!isEmpty(p)) data.systems[id] = isEmpty(n) ? p : { ...p, ...n };
      }
    }
    return data;
  }

  return {
    notices,
    // true — לא שומרים לבד (משחק חדש: הדף נטען מחדש אחרי שהשמירה נמחקה)
    get suspended() { return suspended; },
    suspend(on = true) { suspended = !!on; },
    save(slot = 'auto') {
      let ok = false;
      try { ok = write(slot, JSON.stringify(build(slot))); } catch (e) { console.warn('[שמירה] נכשלה', e && e.message); }
      bus.emit(ok ? 'core:saved' : 'core:save-failed', ok ? { slot } : { slot, reason: storage.error || 'write' });
      return ok;
    },
    // העתקה של שמירה (slots.js: האוטומטית → המשבצת הפעילה) — בלי לאסוף שוב את כל המערכות
    copy(from, to) {
      const raw = storage.raw(key(from));
      if (parseSave(raw).state !== 'ok') return false;
      const ok = write(to, raw);
      if (!ok) bus.emit('core:save-failed', { slot: to, reason: storage.error || 'write' });
      return ok;
    },
    load(slot = 'auto') {
      const r = resolve(slot);
      if (r.damaged) {
        const raw = storage.raw(key(slot));
        if (raw) storage.setRaw(key(slot) + '.bad', raw); // מה שנפגם נשאר בצד
        if (r.from === 'bak') notice('recovered', slot, `השמירה האחרונה נפגמה — נטען הגיבוי שלה${r.data.at ? ' (' + when(r.data.at) + ')' : ''}`);
        else if (r.data) notice('recovered', slot, 'השמירה האוטומטית נפגמה — נטענה המשבצת השמורה האחרונה');
        else notice('corrupt', slot, 'השמירה נפגמה ואי אפשר לטעון אותה');
      }
      if (!r.data) return false;
      leaveAll();
      clock.load(r.data.clock);
      const bad = systems.loadAll(r.data.systems, (id) => { const b = read(slot + '.bak'); return b.state === 'ok' ? b.data.systems[id] : null; });
      if (bad.length) {
        const raw = storage.raw(key(slot));
        if (raw) storage.setRaw(key(slot) + '.bad', raw);
        notice('partial', slot, 'חלק מהשמירה נפגם — שאר המשחק נטען');
      }
      bus.emit('core:loaded', { slot });
      return true;
    },
    has(slot = 'auto') { return !!resolve(slot).data; },
    // איפה השחקן עומד בשמירה הזאת ({x, z} או null) — בטעינה, לפני שהמערכות מקבלות אותה
    where(slot = 'auto') {
      const d = resolve(slot).data, p = d && d.systems && d.systems.player;
      return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null;
    },
    info(slot = 'auto') {
      const d = resolve(slot).data;
      return d ? { at: d.at, day: d.clock && d.clock.day } : null;
    },
    remove(slot = 'auto') { for (const e of ['', '.bak', '.bad']) storage.remove(key(slot) + e); },
  };
}

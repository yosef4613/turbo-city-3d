// המעבר ממשימה למשימה (docs/v2/story_tools.md §2): הסיפור מגיע אל השחקן, בלי מסך שעוצר ובלי לחץ.
//   call  — הטלפון מצלצל כשהשחקן פנוי; G עונה. לא ענו — "שיחה שלא נענתה", ומצלצל שוב אחרי remind שניות. בלי עונש.
//   wait  — הדמות עומדת ומחכה במקום; מגיעים, עוצרים — והמשימה מתחילה לבד (G עובד גם הוא).
//   chain — המשימה הבאה מתחילה מיד כשהשיחה של הקודמת נגמרה.
//   event — מתחילה כשעוברים ליד מקום (near, r).
// בלי bridge בנתונים: יש start.at → wait, אין → call. משימה שהופסקה באמצע לא מצלצלת — G ממשיך אותה (engine.js).
// קוד טהור: כל מה שנוגע במשחק עובר דרך h (engine.js). הזמנים — שניות סימולציה.
const RING_EVERY = 3.4; // שניות בין צלצולים
const RINGS = 4;
const QUIET = 3; // כמה זמן השחקן פנוי לפני שמצלצלים
const REMIND = 90;
const SHOW_R = 130; // הדמות שמחכה מופיעה מהמרחק הזה (רחוק — לא רואים אותה "צצה")
const STOP_KMH = 9;
const SETTLE = 0.7; // כמה זמן עומדים ליד הדמות לפני שהשיחה מתחילה
export const MAX_DELAY = 12; // ההמתנה בין משימות: עד 12 שנ' (חוץ ממי שכתב bridge.after)

export function bridgeOf(def) {
  const s = (def && def.start) || {};
  const b = s.bridge || {};
  return { ...b, kind: b.kind || (s.at ? 'wait' : 'call'), char: b.char || def.giver || null, remind: Number.isFinite(b.remind) ? b.remind : REMIND };
}
// ההמתנה עד שהמשימה נפתחת
export function bridgeDelay(def) {
  const s = (def && def.start) || {}, b = s.bridge || {};
  if (b.kind === 'chain') return Math.max(0, Number(b.after) || 0);
  if (Number.isFinite(b.after)) return Math.max(0, b.after);
  return Math.min(s.delay || 0, MAX_DELAY);
}

// h: { story() → {id, def, at, resume}|null, start(id), calm() → '' או סיבה, talking() → bool, pos() → {x,z,kmh,mode,vid},
//      startR2(a) → רדיוס², place(spec) → {x,z}, ring(), missed(name, a), show(char, at) → bool, npc(char) → {x,z}|null, emit(type, e), name(char) }
export function createFlow(h) {
  let cur = null; // {id, b, phase:'quiet'|'ring'|'missed'|'wait', t, n, near, shown, at}

  function reset() { cur = null; }

  function begin(a) {
    const b = bridgeOf(a.def);
    cur = { id: a.id, b, phase: b.kind === 'call' ? 'quiet' : 'wait', t: 0, n: 0, settle: 0, shown: false, at: b.kind === 'event' && b.near ? h.place(b.near) : a.at };
    if (cur.b.kind === 'event' && !cur.at) { cur.b.kind = 'call'; cur.phase = 'quiet'; } // אין מקום — מתקשרים
  }

  function callTick(dt, a) {
    const why = h.calm();
    if (cur.phase === 'ring') {
      // התחיל משהו באמצע הצלצול (משטרה, תפריט) — מפסיקים, ומנסים שוב כשנרגע
      if (why && why !== 'talk') { cur.phase = 'quiet'; cur.t = 0; cur.n = 0; h.emit('story:ring', { id: a.id, on: false, why }); return; }
      cur.t += dt;
      if (cur.t < RING_EVERY) return;
      cur.t = 0;
      if (++cur.n >= RINGS) {
        cur.phase = 'missed';
        h.emit('story:ring', { id: a.id, on: false, why: 'missed' });
        h.missed(h.name(cur.b.char), a, !cur.told);
        cur.told = true;
      } else h.ring();
      return;
    }
    if (why) { cur.t = Math.min(cur.t, cur.phase === 'quiet' ? 0 : cur.t); return; }
    cur.t += dt;
    if (cur.t < (cur.phase === 'quiet' ? QUIET : cur.b.remind)) return;
    cur.phase = 'ring'; cur.t = 0; cur.n = 0;
    h.ring();
    h.emit('story:ring', { id: a.id, on: true, char: cur.b.char });
  }

  function waitTick(dt, a) {
    const p = h.pos(), at = cur.at;
    if (!at) return;
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (cur.b.kind === 'event') {
      if (d <= (cur.b.r || 40) && !h.talking()) h.start(a.id);
      return;
    }
    if (!cur.shown && d < SHOW_R && cur.b.char) { cur.shown = true; h.show(cur.b.char, at); }
    const g = cur.shown && cur.b.char ? h.npc(cur.b.char) : null;
    const r2 = h.startR2(a);
    const here = d * d <= r2 && (p.mode === 'foot' ? !g || Math.hypot(p.x - g.x, p.z - g.z) < 9 || d < 9 : p.kmh < STOP_KMH);
    if (!here) { cur.settle = 0; return; }
    // קודם נגמרת השיחה של המשימה הקודמת. טלפון פתוח ('ui') לא מפריע: השחקן עומד מול הדמות
    const why = h.calm();
    if (h.talking() || (why && why !== 'ui' && why !== 'talk')) return;
    cur.settle += dt;
    if (cur.settle < SETTLE) return;
    // הדמות עומדת בחוץ: יוסף יוצא אליה מהרכב, והשיחה מתחילה ברגל (פעם אחת; לא יצא — מתחילים אחרי 4 שנ')
    if (g && p.vid && !cur.out) { cur.out = true; cur.settle = SETTLE - 4; h.getOut(); return; }
    if (cur.out && p.vid === null && cur.settle < SETTLE - 2.6) return;
    h.start(a.id);
  }

  return {
    tick(dt) {
      const a = h.story();
      if (!a || a.resume) { if (cur) reset(); return; }
      if (!cur || cur.id !== a.id) begin(a);
      if (cur.b.kind === 'chain') { if (!h.talking() && !(h.hands && h.hands())) h.start(a.id); return; } // לא באמצע דיג: השיחה הייתה נפתחת מתחת לחלון החכות
      if (cur.b.kind === 'call') callTick(dt, a);
      else waitTick(dt, a);
    },
    ringing: () => !!cur && cur.phase === 'ring',
    // מצב לשורה של המסך: 'ring' · 'missed' · 'quiet' · 'wait'
    state: () => (cur ? { id: cur.id, kind: cur.b.kind, phase: cur.phase, char: cur.b.char } : null),
    // "לא עכשיו": מפסיק לצלצל עד התזכורת
    dismiss() { if (cur && cur.phase === 'ring') { cur.phase = 'missed'; cur.t = 0; cur.told = true; } },
    reset,
  };
}

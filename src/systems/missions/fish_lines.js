// הדיג בסיפור, מחוץ למשימות: (1) זוכרים מי דג בלילה מהחוף — נחום מזכיר את זה ב-m19 (actions/ch3_fish_links.js).
// (2) בלילה שקט, בלי משימה ובלי שיחה, נחום מתקשר ומזמין לדוג — פעם אחת לכל היותר בכל פרק (3–6), ורק אחרי m12.
// (3) התשובה לשאלה באי (m23): הדגים שבצידנית נמסרים, ומשלמים עליהם מחיר מלא ועוד 150 ₪.
// השורות: data/story/fish_lines.json.
export const fishTalk = { boat: null, crate: null, calls: [] };
const ASK = 'story:fish23', BONUS = 150;
const QUIET = 45; // שניות של שקט לפני שנחום מתקשר

export function createFishLines(ctx, eng, data) {
  if (!data) return;
  Object.assign(fishTalk, { boat: data.boat, crate: data.crate, calls: data.calls || [] });
  const A = (n) => { try { return ctx.api(n); } catch { return null; } };
  const play = (kind, l) => eng._debug.comms.play({ kind, lines: [l] }, { owner: 'fish:story' });
  ctx.on('fishing:landed', (e) => { const h = ctx.clock.tod; if (e && e.water === 'shore' && (h >= 19.5 || h < 5)) eng.api.setFlag('fish_night', true); });
  ctx.on('ui:choice', (e) => {
    if (!e || e.id !== ASK || e.choice !== 0) return;
    const F = A('fishing'); if (!F) return;
    const sum = F.quote(1), r = F.sell(0, 'island'); if (!r || !r.count) return;
    A('economy').add(sum + BONUS, 'story:דגים לאי');
    eng._debug.comms.notify(`מסרת ${r.count === 1 ? 'דג אחד' : `${r.count} דגים`} לאי — ועד האי שילם ‎₪${sum + BONUS}`, { kind: 'ok', ms: 5000 });
    play('msg', data.thanks);
  });
  let quiet = 0, acc = 0;
  return {
    tick(dt) {
      if ((acc += dt) < 1) return; const d = acc; acc = 0;
      const h = ctx.clock.tod, S = eng.api;
      if (S.active() || eng._debug.comms.busy() || h < 20 || h > 23.4 || !S.isDone('m12') || !A('fishing')) { quiet = 0; return; }
      if ((quiet += d) < QUIET) return;
      const ch = chapter(S), l = fishTalk.calls.find((q) => q.ch === ch);
      if (!l || S.flag('fish_call_' + ch) || A('fishing').busy()) { quiet = 0; return; }
      if (A('render').weather() !== 'clear') { quiet = 0; return; }
      S.setFlag('fish_call_' + ch, true); quiet = 0;
      play('call', l.line);
    },
  };
}
// הפרק שאחרי המשימה האחרונה שהושלמה: m12–m15 → 3, עד m20 → 4, עד m25 → 5, ואחר כך 6
function chapter(S) { let n = 12; while (n < 30 && S.isDone('m' + (n + 1))) n++; return n >= 30 ? 7 : Math.max(3, Math.min(6, Math.floor(n / 5) + 1)); }

// הנשר של כיכר העיר (m52): הכן עומד מתחילת המשימה, והנשר עליו לתמיד — מהדגל eagle_square. הדגם והבנייה: eagle_stone.js, נטען רק כשמתקרבים.
const AT = { x: 1961, z: 1698 };
let ctx = null, S = null, MOD = null, wait = null; const HOLD = { on: false };
/** הבמה מציבה נשר משלה (ההנחה מהמסוק), ורק הכן קבוע */
export const holdSquare = (on) => { HOLD.on = !!on; };
export const WORLD = {
  init(c) { ctx = c; },
  tick() {
    let full = false, base = false; try { const M = ctx.api('missions'), a = M.active(); full = !!M.flag('eagle_square') && !HOLD.on; base = full || HOLD.on || !!(a && a.id === 'm52'); } catch { /* */ }
    const p = ctx.api('player').position(), d = p && Number.isFinite(p.x) ? Math.hypot(p.x - AT.x, p.z - AT.z) : 1e9;
    if (S && (!base || S.full !== full || d > 560)) { S.drop(); S = null; }
    if (S || !base || d > 480) return; if (MOD) S = MOD.buildSquare(ctx, full); else if (!wait) wait = import('./eagle_stone.js').then((m) => { MOD = m; }).catch(() => { wait = null; });
  },
  dispose() { if (S) { S.drop(); S = null; } },
};

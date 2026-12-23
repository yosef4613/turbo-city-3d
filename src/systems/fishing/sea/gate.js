// השער של הים העמוק: הדבר היחיד שנטען עם המשחק. פעם בשנייה — מרחק מהמרינה; עד 620 מ' (או כשיש השכרה פתוחה בשמירה) טוען את index.js.
const NEAR = 620, C = [838, 1140];
const DECKS = [[840, 1095], [840, 1140], [840, 1185]]; // קצות המזחים שהסירות קשורות בהם (sea.json · berth.deck)
export function createSeaGate(ctx, core) {
  let sea = null, p = null, t = 0, saved = null;
  // נטען רחוק מהמרינה, בסירה שלך (שמירה בלב ים)
  const ownBoat = () => { const v = ctx.api('player').vehicle(), B = v && ctx.api('boats'); return !!(B && B.boatOf && B.boatOf(v)); };
  function load() {
    if (!p) p = import('./index.js').then((m) => m.createSea(ctx, core)).then((s) => { sea = s; if (saved) { s.load(saved); saved = null; } return s; }).catch((e) => { p = null; ctx.warn('הים העמוק לא נטען: ' + (e && (e.stack || e.message))); return null; });
    return p;
  }
  return {
    // כאן ה-F שייך לסירות (לשכור, מבחן) ולא ל"לדוג כאן" של היבשה
    owns: (x, z) => DECKS.some((d) => Math.hypot(x - d[0] - 1, z - d[1]) < 8),
    load, ready: () => !!sea, get: () => sea,
    update(dt) {
      if (sea) { sea.update(dt); return; }
      if ((t += dt) < 1) return; t = 0;
      const P = ctx.api('player').position(); if (!P) return;
      if (Math.hypot(P.x - C[0], P.z - C[1]) < NEAR || (saved && saved.aboard) || ownBoat()) load();
    },
    frame(alpha, real) { if (sea) sea.frame(alpha, real); },
    save: () => (sea ? sea.save() : saved),
    load_(s) { if (sea) sea.load(s); else saved = s && typeof s === 'object' ? s : null; },
    snapshot: () => (sea ? sea.snapshot() : null),
    dispose() { if (sea) sea.dispose(); sea = null; },
  };
}
